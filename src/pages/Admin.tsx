import { useState, useEffect, useRef, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import {
  useAdminProjects, useCreateProject, useUpdateProject, useDeleteProject, useDuplicateProject, useReorderProjects, type Project,
} from "@/hooks/useProjects";
import { useAdminGuestBook, useDeleteGuestBookEntry } from "@/hooks/useGuestBook";
import {
  useAdminSponsors, useCreateSponsor, useUpdateSponsor, useDeleteSponsor, useReorderSponsors, uploadSponsorLogo, type Sponsor,
} from "@/hooks/useSponsors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import {
  Loader2, Plus, Pencil, Trash2, ExternalLink, ArrowLeft, Copy, GripVertical, AlertCircle, Gamepad2, MessageSquare, FolderKanban, Handshake, Stamp, Upload, RefreshCw,
} from "lucide-react";
import { previewSrcFor, isStoredAutoCapture } from "@/lib/preview";
import { projectPresentation, projectHrefForSave } from "@/lib/studio-projects";
import { useAdminStampReactions } from "@/hooks/useStampReactions";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { format } from "date-fns";
import { useSEO } from "@/hooks/useSEO";

const DEFAULT_GRADIENT = "bg-gradient-to-br from-pink-400 to-rose-500";
const PROJECT_CATEGORIES = ["Games", "Web experiences", "Objects"] as const;
const emptyProject = { title: "", description: "", href: "", tag: "", category: "Web experiences" as typeof PROJECT_CATEGORIES[number], is_visible: true, show_text_overlay: true };
const emptySponsor = { name: "", website_url: "", balloon_text: "Your Brand Here", is_visible: true };
const CATEGORY_COLORS: Record<string, string> = {
  feedback: "bg-muted text-muted-foreground",
  idea: "bg-accent/20 text-accent",
  sponsorship: "bg-primary/20 text-primary",
  private: "bg-secondary/20 text-secondary",
};
const fmtDate = (d: string) => format(new Date(d), "MMM d, yyyy");

/** Draggable admin row: handle, thumbnail, title/subtitle, visibility switch and actions. */
function SortableRow({ id, visible, thumb, title, lines, onToggle, children }: {
  id: string; visible: boolean; thumb: ReactNode; title: string; lines: ReactNode; onToggle: () => void; children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <Card ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }} className={`${!visible ? "opacity-60" : ""} ${isDragging ? "shadow-lg" : ""}`}>
      <CardContent className="flex items-center gap-4 p-4">
        <button {...attributes} {...listeners} className="cursor-grab touch-none text-muted-foreground hover:text-foreground active:cursor-grabbing">
          <GripVertical className="h-5 w-5" />
        </button>
        {thumb}
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-foreground truncate">{title}</h3>
          {lines}
        </div>
        <div className="flex items-center gap-2">
          <Switch checked={visible} onCheckedChange={onToggle} />
          {children}
        </div>
      </CardContent>
    </Card>
  );
}

const IconButton = ({ onClick, title, children }: { onClick: () => void; title?: string; children: ReactNode }) => (
  <Button variant="ghost" size="icon" onClick={onClick} title={title}>{children}</Button>
);
const LinkButton = ({ href }: { href: string }) => (
  <Button variant="ghost" size="icon" asChild><a href={href} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" /></a></Button>
);
const Skeletons = ({ count, className }: { count: number; className: string }) => (
  <div className="space-y-3">{Array.from({ length: count }, (_, i) => <Skeleton key={i} className={className} />)}</div>
);
const Field = ({ id, label, hint, children }: { id?: string; label: string; hint?: string; children: ReactNode }) => (
  <div className="space-y-2"><Label htmlFor={id}>{label}</Label>{children}{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>
);
const VisibilitySwitch = ({ id, hint, checked, onChange }: { id: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <div className="flex items-center justify-between rounded-lg border p-3">
    <div className="space-y-0.5"><Label htmlFor={id}>Visible on homepage</Label><p className="text-xs text-muted-foreground">{hint}</p></div>
    <Switch id={id} checked={checked} onCheckedChange={onChange} />
  </div>
);
const EmptyCard = ({ children }: { children: ReactNode }) => (
  <Card className="border-dashed"><CardContent className="flex flex-col items-center justify-center py-12">{children}</CardContent></Card>
);
const Centered = ({ text }: { text: string }) => (
  <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
    <Loader2 className="h-8 w-8 animate-spin text-primary" />
    <p className="text-sm text-muted-foreground">{text}</p>
  </div>
);
const CountBadge = ({ n }: { n: number }) => (n > 0 ? <Badge variant="secondary" className="ml-1">{n}</Badge> : null);

function ConfirmDelete({ open, title, what, pending, onClose, onConfirm }: {
  open: boolean; title: string; what: string; pending: boolean; onClose: () => void; onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>This action cannot be undone. This will permanently delete the {what}.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
            {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Keeps a local copy of a server list for optimistic drag-and-drop reordering. */
function useSortableList<T extends { id: string }>(source: T[] | undefined, save: (rows: { id: string; display_order: number }[]) => Promise<unknown>, onError: (e: Error) => void) {
  const [items, setItems] = useState<T[]>([]);
  useEffect(() => { if (source) setItems(source); }, [source]);
  const onDragEnd = async ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const next = arrayMove(items, items.findIndex((i) => i.id === active.id), items.findIndex((i) => i.id === over.id));
    setItems(next);
    try { await save(next.map((i, display_order) => ({ id: i.id, display_order }))); }
    catch (e) { setItems(source || []); onError(e as Error); }
  };
  return { items, onDragEnd };
}

export default function Admin() {
  useSEO({
    title: "Admin — Bryan LauWK",
    description: "Internal control room for managing drops, guest book and sponsors on bryanlauwk.fun.",
    canonical: "https://www.bryanlauwk.fun/admin",
    noindex: true,
  });
  const navigate = useNavigate();
  const { user, isAdmin, loading: authLoading, signOut } = useAuth();

  // Only fetch data when user is confirmed admin
  const shouldFetchData = !authLoading && !!user && isAdmin;
  const { data: projects, isLoading: projectsLoading, error: projectsError } = useAdminProjects(shouldFetchData);
  const { data: guestBookEntries, isLoading: guestBookLoading } = useAdminGuestBook(shouldFetchData);
  const { data: stampReactionRows, isLoading: stampReactionsLoading, error: stampReactionsError } = useAdminStampReactions(shouldFetchData);
  const { data: sponsors, isLoading: sponsorsLoading } = useAdminSponsors(shouldFetchData);
  const deleteGuestBookEntry = useDeleteGuestBookEntry();
  const createSponsor = useCreateSponsor();
  const updateSponsor = useUpdateSponsor();
  const deleteSponsor = useDeleteSponsor();
  const reorderSponsors = useReorderSponsors();
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const deleteProject = useDeleteProject();
  const duplicateProject = useDuplicateProject();
  const reorderProjects = useReorderProjects();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [formData, setFormData] = useState(emptyProject);
  const [deleteGuestEntryId, setDeleteGuestEntryId] = useState<string | null>(null);
  const [sponsorDialogOpen, setSponsorDialogOpen] = useState(false);
  const [editingSponsor, setEditingSponsor] = useState<Sponsor | null>(null);
  const [sponsorForm, setSponsorForm] = useState(emptySponsor);
  const [sponsorLogoFile, setSponsorLogoFile] = useState<File | null>(null);
  const [sponsorLogoPreview, setSponsorLogoPreview] = useState<string | null>(null);
  const [deleteSponsorId, setDeleteSponsorId] = useState<string | null>(null);
  const sponsorFileRef = useRef<HTMLInputElement>(null);

  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const fail = (title: string) => (error: Error) => toast.error(title, { description: error.message });
  /** Runs a mutation and toasts its success message or the error. */
  const attempt = async (action: () => Promise<unknown>, success: string | { title: string; description: string }) => {
    try { await action(); toast.success(typeof success === "string" ? success : success.title, typeof success === "string" ? undefined : { description: success.description }); return true; }
    catch (error) { fail("Error")(error as Error); return false; }
  };
  const projectList = useSortableList(projects, reorderProjects.mutateAsync, fail("Error reordering"));
  const sponsorList = useSortableList(sponsors, reorderSponsors.mutateAsync, fail("Error reordering"));
  const setProjectField = (patch: Partial<typeof emptyProject>) => setFormData((p) => ({ ...p, ...patch }));
  const setSponsorField = (patch: Partial<typeof emptySponsor>) => setSponsorForm((p) => ({ ...p, ...patch }));

  useEffect(() => {
    if (authLoading) return;
    if (!user) navigate("/auth");
    else if (!isAdmin) {
      toast.error("Access Denied", { description: "You don't have admin privileges." });
      navigate("/");
    }
  }, [authLoading, user, isAdmin, navigate, toast]);

  const handleOpenDialog = (project?: Project) => {
    setEditingProject(project ?? null);
    setFormData(project ? {
      title: project.title, description: project.description || "", href: project.href === "#" ? "" : project.href, tag: project.tag || "",
      category: projectPresentation(project).category,
      is_visible: project.is_visible, show_text_overlay: project.show_text_overlay,
    } : emptyProject);
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      toast.error("Title required", { description: "Please enter a project title." });
      return;
    }
    const submitData = { ...formData, href: projectHrefForSave(formData.href), tag: formData.tag.trim() || null };
    const ok = editingProject
      ? await attempt(() => updateProject.mutateAsync({ id: editingProject.id, ...submitData }), "Project updated!")
      : await attempt(() => createProject.mutateAsync({ ...submitData, color: DEFAULT_GRADIENT, image_url: null }), "Project created!");
    if (ok) { setDialogOpen(false); setFormData(emptyProject); setEditingProject(null); }
  };

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this project?")) attempt(() => deleteProject.mutateAsync(id), "Project deleted!");
  };

  // Auto-captured screenshots can be refreshed: clearing image_url makes
  // previewSrcFor fall back to a fresh live capture (cache-busted by the new
  // updated_at stamp). Hand-picked custom images are protected from deletion.
  const handleRecapture = (project: Project) => {
    if (project.image_url && !isStoredAutoCapture(project.image_url)) {
      toast("Custom image protected", { description: "This preview was uploaded by hand and won't be replaced." });
    } else if (project.image_url) {
      attempt(() => updateProject.mutateAsync({ id: project.id, image_url: null }), { title: "Preview refreshed", description: "A fresh live screenshot is being captured now." });
    } else {
      // No stored image: bump updated_at so the live capture re-shoots.
      attempt(() => updateProject.mutateAsync({ id: project.id, href: project.href }), { title: "Live preview refreshed", description: "The new screenshot appears in a few seconds." });
    }
  };

  const handleDeleteGuestEntry = async () => {
    if (!deleteGuestEntryId) return;
    await attempt(() => deleteGuestBookEntry.mutateAsync(deleteGuestEntryId), "Entry deleted!");
    setDeleteGuestEntryId(null);
  };

  const handleOpenSponsorDialog = (sponsor?: Sponsor) => {
    setEditingSponsor(sponsor ?? null);
    setSponsorForm(sponsor ? { name: sponsor.name, website_url: sponsor.website_url || "", balloon_text: sponsor.balloon_text || "Your Brand Here", is_visible: sponsor.is_visible } : emptySponsor);
    setSponsorLogoPreview(sponsor?.logo_url ?? null);
    setSponsorLogoFile(null);
    setSponsorDialogOpen(true);
  };

  const handleSponsorLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) { setSponsorLogoFile(file); setSponsorLogoPreview(URL.createObjectURL(file)); }
  };

  const handleSponsorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sponsorForm.name.trim()) { toast.error("Name required"); return; }
    const ok = await attempt(async () => {
      const data = {
        name: sponsorForm.name.trim(),
        logo_url: sponsorLogoFile ? await uploadSponsorLogo(sponsorLogoFile) : editingSponsor?.logo_url || null,
        website_url: sponsorForm.website_url.trim() || null,
        balloon_text: sponsorForm.balloon_text.trim() || "Your Brand Here",
        is_visible: sponsorForm.is_visible,
      };
      await (editingSponsor ? updateSponsor.mutateAsync({ id: editingSponsor.id, ...data }) : createSponsor.mutateAsync(data));
    }, editingSponsor ? "Sponsor updated!" : "Sponsor added!");
    if (ok) setSponsorDialogOpen(false);
  };

  const handleDeleteSponsor = async () => {
    if (!deleteSponsorId) return;
    await attempt(() => deleteSponsor.mutateAsync(deleteSponsorId), "Sponsor deleted!");
    setDeleteSponsorId(null);
  };

  if (authLoading) return <Centered text="Signing you in..." />;
  if (user && !isAdmin) return <Centered text="Checking admin access..." />;
  if (!user || !isAdmin) return null;

  const projectCount = projects?.length ?? 0;
  const guestBookCount = guestBookEntries?.length ?? 0;
  const sponsorCount = sponsors?.length ?? 0;
  const stampReactionCount = (stampReactionRows ?? []).reduce((sum, row) => sum + row.reaction_count, 0);
  const projectSaving = createProject.isPending || updateProject.isPending;
  const sponsorSaving = createSponsor.isPending || updateSponsor.isPending;
  const deleteButton = (onClick: () => void) => <IconButton onClick={onClick}><Trash2 className="h-4 w-4 text-destructive" /></IconButton>;
  const categoryBadge = (category: string) => <Badge variant="outline" className={`text-[10px] ${CATEGORY_COLORS[category] || ""}`}>{category}</Badge>;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-4">
            <IconButton onClick={() => navigate("/")}><ArrowLeft className="h-5 w-5" /></IconButton>
            <div>
              <h1 className="font-display text-xl font-bold text-foreground">Admin Dashboard</h1>
              <p className="text-sm text-muted-foreground">
                {projectCount} project{projectCount !== 1 ? "s" : ""} · {sponsorCount} sponsor{sponsorCount !== 1 ? "s" : ""} · {guestBookCount} guest book entr{guestBookCount !== 1 ? "ies" : "y"}
              </p>
            </div>
          </div>
          <Button variant="outline" onClick={() => signOut()}>Sign Out</Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Tabs defaultValue="projects" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 max-w-2xl">
            <TabsTrigger value="projects" className="flex items-center gap-2"><FolderKanban className="h-4 w-4" />Projects</TabsTrigger>
            <TabsTrigger value="guestbook" className="flex items-center gap-2"><MessageSquare className="h-4 w-4" />Messages<CountBadge n={guestBookCount} /></TabsTrigger>
            <TabsTrigger value="stamps" className="flex items-center gap-2"><Stamp className="h-4 w-4" />Stamps<CountBadge n={stampReactionCount} /></TabsTrigger>
            <TabsTrigger value="sponsors" className="flex items-center gap-2"><Handshake className="h-4 w-4" />Sponsors<CountBadge n={sponsorCount} /></TabsTrigger>
          </TabsList>

          <TabsContent value="projects" className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-foreground">Manage Projects</h2>
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button onClick={() => handleOpenDialog()}><Plus className="mr-2 h-4 w-4" />Add Project</Button>
                </DialogTrigger>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle className="font-display">{editingProject ? "Edit Project" : "Add New Project"}</DialogTitle>
                    <DialogDescription>Fill in the details for your project card.</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <Field id="title" label="Title *">
                      <Input id="title" placeholder="P02, Block Blast, etc." value={formData.title} onChange={(e) => setProjectField({ title: e.target.value })} required />
                    </Field>
                    <Field id="description" label="Description">
                      <Input id="description" placeholder="A fun puzzle game" value={formData.description} onChange={(e) => setProjectField({ description: e.target.value })} />
                    </Field>
                    <Field label="Category" hint="The label shown on the homepage card. Games get a “Play” link; the rest get “Explore”.">
                      <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
                        {PROJECT_CATEGORIES.map((c) => <Button key={c} type="button" size="sm" variant={formData.category === c ? "default" : "outline"} aria-pressed={formData.category === c} onClick={() => setProjectField({ category: c })}>{c}</Button>)}
                      </div>
                    </Field>
                    <Field id="href" label="URL" hint="Leave empty if there is no link yet; the card shows “In progress”.">
                      <Input id="href" type="url" placeholder="https://..." value={formData.href} onChange={(e) => setProjectField({ href: e.target.value })} />
                    </Field>
                    <Field id="tag" label="Audience Tag" hint="Your own note. Not shown on the homepage.">
                      <Input id="tag" placeholder="Gamers, Foodies, Data Nerds..." value={formData.tag} onChange={(e) => setProjectField({ tag: e.target.value })} />
                    </Field>
                    <VisibilitySwitch id="visibility" hint="Hidden projects won't appear on the public site" checked={formData.is_visible} onChange={(is_visible) => setProjectField({ is_visible })} />
                    <div className="flex items-center justify-between">
                      <Label htmlFor="text-overlay">Show text overlay</Label>
                      <Switch id="text-overlay" checked={formData.show_text_overlay} onCheckedChange={(show_text_overlay) => setProjectField({ show_text_overlay })} />
                    </div>
                    <Button type="submit" className="w-full" disabled={projectSaving}>
                      {projectSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {editingProject ? "Update Project" : "Create Project"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            {projectsLoading ? <Skeletons count={3} className="h-24 w-full" /> : projectsError ? (
              <Card className="border-destructive">
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <AlertCircle className="h-12 w-12 text-destructive mb-4" />
                  <p className="text-destructive font-medium">Failed to load projects</p>
                  <p className="text-sm text-muted-foreground">{(projectsError as Error).message}</p>
                </CardContent>
              </Card>
            ) : projectList.items.length === 0 ? (
              <EmptyCard>
                <p className="mb-4 text-muted-foreground">No projects yet</p>
                <Button onClick={() => handleOpenDialog()}><Plus className="mr-2 h-4 w-4" />Add your first project</Button>
              </EmptyCard>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={projectList.onDragEnd}>
                <SortableContext items={projectList.items.map((p) => p.id)} strategy={verticalListSortingStrategy}>
                  <div className="space-y-3">
                    {projectList.items.map((project) => {
                      const src = previewSrcFor(project);
                      return (
                        <SortableRow
                          key={project.id}
                          id={project.id}
                          visible={project.is_visible}
                          title={project.title}
                          onToggle={() => attempt(() => updateProject.mutateAsync({ id: project.id, is_visible: !project.is_visible }), project.is_visible ? "Project hidden" : "Project visible")}
                          thumb={
                            <div className={`h-16 w-24 flex-shrink-0 overflow-hidden rounded-lg ${project.color}`}>
                              {src ? <img src={src} alt={project.title} className="h-full w-full object-cover" /> : (
                                <div className="flex h-full w-full items-center justify-center"><Gamepad2 className="h-6 w-6 opacity-30 text-primary-foreground" /></div>
                              )}
                            </div>
                          }
                          lines={<>
                            {project.description && <p className="text-sm text-muted-foreground truncate">{project.description}</p>}
                            <p className="text-xs text-muted-foreground truncate">{project.href !== "#" ? project.href : "No URL set"}</p>
                          </>}
                        >
                          <IconButton onClick={() => handleRecapture(project)} title={project.image_url && !isStoredAutoCapture(project.image_url) ? "Custom image is protected" : "Recapture preview now"}><RefreshCw className="h-4 w-4" /></IconButton>
                          <IconButton onClick={() => attempt(() => duplicateProject.mutateAsync(project), "Project duplicated!")} title="Duplicate"><Copy className="h-4 w-4" /></IconButton>
                          {project.href !== "#" && <LinkButton href={project.href} />}
                          <IconButton onClick={() => handleOpenDialog(project)}><Pencil className="h-4 w-4" /></IconButton>
                          {deleteButton(() => handleDelete(project.id))}
                        </SortableRow>
                      );
                    })}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </TabsContent>

          <TabsContent value="guestbook" className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-foreground">Guest Book Entries</h2>
            </div>
            {guestBookLoading ? <Skeletons count={5} className="h-16 w-full" /> : !guestBookEntries?.length ? (
              <EmptyCard>
                <MessageSquare className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground">No guest book entries yet</p>
                <p className="text-sm text-muted-foreground">Entries will appear here when visitors sign your guest book.</p>
              </EmptyCard>
            ) : (
              <>
                <div className="hidden md:block">
                  <Card>
                    <ScrollArea className="h-[500px]">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-[130px]">Name</TableHead>
                            <TableHead className="w-[90px]">Type</TableHead>
                            <TableHead>Message</TableHead>
                            <TableHead className="w-[140px]">Email</TableHead>
                            <TableHead className="w-[110px]">Date</TableHead>
                            <TableHead className="w-[60px]"></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {guestBookEntries.map((entry) => (
                            <TableRow key={entry.id}>
                              <TableCell className="font-medium">{entry.name}</TableCell>
                              <TableCell>{categoryBadge(entry.category)}</TableCell>
                              <TableCell className="text-muted-foreground max-w-[300px] truncate">{entry.message}</TableCell>
                              <TableCell className="text-muted-foreground text-xs truncate">{entry.email || "—"}</TableCell>
                              <TableCell className="text-muted-foreground text-sm">{fmtDate(entry.created_at)}</TableCell>
                              <TableCell>{deleteButton(() => setDeleteGuestEntryId(entry.id))}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </ScrollArea>
                  </Card>
                </div>
                <div className="md:hidden space-y-3">
                  {guestBookEntries.map((entry) => (
                    <Card key={entry.id}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <span className="font-medium text-foreground truncate">{entry.name}</span>
                              {categoryBadge(entry.category)}
                              <span className="text-xs text-muted-foreground">{fmtDate(entry.created_at)}</span>
                            </div>
                            {entry.email && <p className="text-xs text-muted-foreground/70 mb-1">{entry.email}</p>}
                            <p className="text-sm text-muted-foreground">{entry.message}</p>
                          </div>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteGuestEntryId(entry.id)} className="flex-shrink-0">
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </>
            )}
          </TabsContent>

          <TabsContent value="stamps" className="space-y-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-foreground">Visitor stamp reactions</h2>
              <p className="mt-1 text-sm text-muted-foreground">Anonymous totals by stamp, page, and section. No names or device details are collected.</p>
            </div>
            {stampReactionsLoading ? (
              <div className="space-y-3"><Skeleton className="h-20 w-full" /><Skeleton className="h-48 w-full" /></div>
            ) : stampReactionsError ? (
              <Card><CardContent className="py-8 text-sm text-destructive">Could not load stamp reactions: {stampReactionsError.message}</CardContent></Card>
            ) : !stampReactionRows?.length ? (
              <Card className="border-dashed"><CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Stamp className="mb-3 h-10 w-10 text-muted-foreground/50" />
                <p className="font-medium text-foreground">No reactions yet</p>
                <p className="mt-1 text-sm text-muted-foreground">Visitor stamps will show up here once the database migration is applied.</p>
              </CardContent></Card>
            ) : (
              <>
                <Card><CardContent className="flex items-center gap-4 p-5">
                  <div className="flex h-11 w-11 items-center justify-center border border-primary/40 bg-primary/10 text-primary"><Stamp className="h-5 w-5" /></div>
                  <div><p className="text-2xl font-bold tabular-nums text-foreground">{stampReactionCount}</p><p className="text-xs uppercase tracking-wider text-muted-foreground">total stamps</p></div>
                </CardContent></Card>
                <Card>
                  <ScrollArea className="h-[520px]">
                    <Table>
                      <TableHeader><TableRow>
                        <TableHead>Stamp</TableHead><TableHead>Page</TableHead><TableHead>Section</TableHead><TableHead className="text-right">Count</TableHead>
                      </TableRow></TableHeader>
                      <TableBody>
                        {stampReactionRows.map((row) => (
                          <TableRow key={`${row.label}-${row.page_path}-${row.area_key}`}>
                            <TableCell><Badge variant="outline" className="border-primary/50 text-primary">{row.label}</Badge></TableCell>
                            <TableCell className="font-mono text-xs">{row.page_path}</TableCell>
                            <TableCell className="text-muted-foreground">{row.area_key === "page" ? "Whole page" : row.area_key}</TableCell>
                            <TableCell className="text-right font-mono font-bold tabular-nums">{row.reaction_count}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                </Card>
              </>
            )}
          </TabsContent>

          <TabsContent value="sponsors" className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-foreground">Manage Sponsors</h2>
              <Dialog open={sponsorDialogOpen} onOpenChange={setSponsorDialogOpen}>
                <DialogTrigger asChild>
                  <Button onClick={() => handleOpenSponsorDialog()}><Plus className="mr-2 h-4 w-4" />Add Sponsor</Button>
                </DialogTrigger>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle className="font-display">{editingSponsor ? "Edit Sponsor" : "Add Sponsor"}</DialogTitle>
                    <DialogDescription>Upload a brand logo and configure the sponsor.</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleSponsorSubmit} className="space-y-4">
                    <Field id="sponsor-name" label="Name *">
                      <Input id="sponsor-name" placeholder="Brand name" value={sponsorForm.name} onChange={(e) => setSponsorField({ name: e.target.value })} required />
                    </Field>
                    <Field label="Logo (optional)" hint="JPEG, PNG, GIF, or WebP. Max 5MB.">
                      <div className="flex items-center gap-4">
                        {sponsorLogoPreview && <img src={sponsorLogoPreview} alt="Preview" className="h-12 w-auto max-w-[100px] object-contain rounded border border-border bg-background p-1" />}
                        <Button type="button" variant="outline" onClick={() => sponsorFileRef.current?.click()}>
                          <Upload className="mr-2 h-4 w-4" />{sponsorLogoPreview ? "Change" : "Upload"}
                        </Button>
                        <input ref={sponsorFileRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" className="hidden" onChange={handleSponsorLogoChange} />
                      </div>
                    </Field>
                    <Field id="sponsor-url" label="Website URL">
                      <Input id="sponsor-url" type="url" placeholder="https://..." value={sponsorForm.website_url} onChange={(e) => setSponsorField({ website_url: e.target.value })} />
                    </Field>
                    <Field id="sponsor-balloon-text" label="Balloon Display Text" hint="Text shown on the floating balloon ad placeholder.">
                      <Input id="sponsor-balloon-text" placeholder="Your Brand Here" value={sponsorForm.balloon_text} onChange={(e) => setSponsorField({ balloon_text: e.target.value })} />
                    </Field>
                    <VisibilitySwitch id="sponsor-visibility" hint="Hidden sponsors won't appear publicly" checked={sponsorForm.is_visible} onChange={(is_visible) => setSponsorField({ is_visible })} />
                    <Button type="submit" className="w-full" disabled={sponsorSaving}>
                      {sponsorSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {editingSponsor ? "Update Sponsor" : "Add Sponsor"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            {sponsorsLoading ? <Skeletons count={3} className="h-20 w-full" /> : sponsorList.items.length === 0 ? (
              <EmptyCard>
                <Handshake className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <p className="mb-4 text-muted-foreground">No sponsors yet</p>
                <Button onClick={() => handleOpenSponsorDialog()}><Plus className="mr-2 h-4 w-4" />Add your first sponsor</Button>
              </EmptyCard>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={sponsorList.onDragEnd}>
                <SortableContext items={sponsorList.items.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                  <div className="space-y-3">
                    {sponsorList.items.map((sponsor) => (
                      <SortableRow
                        key={sponsor.id}
                        id={sponsor.id}
                        visible={sponsor.is_visible}
                        title={sponsor.name}
                        onToggle={() => attempt(() => updateSponsor.mutateAsync({ id: sponsor.id, is_visible: !sponsor.is_visible }), sponsor.is_visible ? "Sponsor hidden" : "Sponsor visible")}
                        thumb={
                          <div className="h-12 w-20 flex-shrink-0 overflow-hidden rounded border border-border bg-background p-1 flex items-center justify-center">
                            {sponsor.logo_url ? <img src={sponsor.logo_url} alt={sponsor.name} className="h-full w-full object-contain" /> : (
                              <span className="text-[10px] text-muted-foreground font-mono text-center leading-tight">Ad Space</span>
                            )}
                          </div>
                        }
                        lines={<p className="text-xs text-muted-foreground truncate">{sponsor.website_url || "No URL"}</p>}
                      >
                        {sponsor.website_url && <LinkButton href={sponsor.website_url} />}
                        <IconButton onClick={() => handleOpenSponsorDialog(sponsor)}><Pencil className="h-4 w-4" /></IconButton>
                        {deleteButton(() => setDeleteSponsorId(sponsor.id))}
                      </SortableRow>
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </TabsContent>
        </Tabs>
      </main>

      <ConfirmDelete open={!!deleteSponsorId} title="Delete Sponsor?" what="sponsor" pending={deleteSponsor.isPending} onClose={() => setDeleteSponsorId(null)} onConfirm={handleDeleteSponsor} />
      <ConfirmDelete open={!!deleteGuestEntryId} title="Delete Guest Book Entry?" what="entry" pending={deleteGuestBookEntry.isPending} onClose={() => setDeleteGuestEntryId(null)} onConfirm={handleDeleteGuestEntry} />
    </div>
  );
}
