import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, ImageIcon, Expand, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { inspectionPhotoFolderName } from "@/lib/inspection-photos";
import { translatedErrorMessage } from "@/lib/error-messages";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from "@/components/ui/carousel";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { galleryVideoEmbed, isGalleryVideo, safeGalleryMediaUrl } from "@/lib/gallery-media";

export const Route = createFileRoute("/inspection-photos/$propertyId")({
  head: () => pageMetadata("Fotos da vistoria", "Consulta às fotos da vistoria de um imóvel da House 302."),
  component: InspectionPhotosPage,
});

function InspectionPhotosPage() {
  const { propertyId } = Route.useParams();
  const [api, setApi] = useState<CarouselApi>();
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState<number | null>(null);
  useEffect(() => {
    if (!api) return;
    const update = () => setSelected(api.selectedScrollSnap());
    update();
    api.on("select", update);
    return () => { api.off("select", update); };
  }, [api]);
  const { data, isLoading, error } = useQuery({
    queryKey: ["inspection-photo-gallery", propertyId],
    queryFn: async () => {
      const gallery = await (supabase as any).rpc("get_inspection_photo_gallery", {
        gallery_property_id: propertyId,
      });

      if (!gallery.error && gallery.data) {
        const extra = await supabase.from("properties").select("video_url").eq("id", propertyId).maybeSingle();
        return { ...gallery.data, video_url: extra.data?.video_url ?? gallery.data.video_url };
      }

      const { data, error } = await supabase
        .from("properties")
        .select(
          "id, code, title, address, neighborhood, city, state, video_url, property_images(id, image_url, sort_order, is_cover, created_at)",
        )
        .eq("id", propertyId)
        .maybeSingle();

      if (error) throw gallery.error;
      return data;
    },
  });

  const media = [...(data?.property_images ?? [])].filter((item: any) => safeGalleryMediaUrl(item.image_url)).sort(
    (a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0),
  );
  const images = media.filter((item: any) => !isGalleryVideo(item.image_url));
  const videos = [...new Set<string>([
    ...media.filter((item: any) => isGalleryVideo(item.image_url)).map((item: any) => item.image_url as string),
    ...(safeGalleryMediaUrl(data?.video_url) ? [safeGalleryMediaUrl(data.video_url)!] : []),
  ])];
  const folderName = data ? inspectionPhotoFolderName(data) : "";

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 md:px-8">
        <header className="flex flex-col gap-3 border-b pb-5 md:flex-row md:items-end md:justify-between">
          <div>
            <Badge variant="outline" className="mb-3 w-fit">Galeria da vistoria</Badge>
            <h1 className="text-2xl font-semibold tracking-normal md:text-3xl">
              {data?.title || "Fotos do imóvel"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {data
                ? [data.address, data.neighborhood, data.city, data.state].filter(Boolean).join(" - ")
                : "Carregando informações do imóvel..."}
            </p>
          </div>
          {data ? (
            <div className="text-left text-sm text-muted-foreground md:text-right">
              <div>Código: <span className="font-medium text-foreground">{data.code || "-"}</span></div>
              <div>Pasta: <span className="font-medium text-foreground">{folderName}</span></div>
              <div>{images.length} foto(s){videos.length ? ` · ${videos.length} vídeo(s)` : ""}</div>
            </div>
          ) : null}
        </header>

        {isLoading ? (
          <div className="rounded-md border p-8 text-sm text-muted-foreground">Carregando fotos...</div>
        ) : error ? (
          <div className="rounded-md border border-destructive/30 bg-destructive/5 p-8 text-sm text-destructive">
            {translatedErrorMessage(error, "Não foi possível carregar a galeria de fotos.")}
          </div>
        ) : !data ? (
          <div className="rounded-md border p-8 text-sm text-muted-foreground">Imóvel não encontrado.</div>
        ) : images.length ? (
          <section aria-label="Fotos da vistoria" className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Fotos</h2>
              <p role="status" className="text-sm text-muted-foreground">Foto {selected + 1} de {images.length}</p>
            </div>
            <Carousel setApi={setApi} opts={{ loop: images.length > 1 }} aria-label="Carrossel de fotos" className="overflow-hidden rounded-lg border bg-card">
              <CarouselContent>
                {images.map((image: any, index: number) => (
                  <CarouselItem key={image.id ?? image.image_url}>
                    <button type="button" aria-label={`Ampliar foto ${index + 1}`} onClick={() => setExpanded(index)} className="relative block w-full bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                      <img src={image.image_url} alt={`Foto ${index + 1} da vistoria`} width={1200} height={800} loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : "low"} className="aspect-[4/3] max-h-[65vh] w-full object-contain" />
                      <span className="absolute bottom-4 right-4 flex items-center gap-2 rounded bg-background/90 px-3 py-2 text-sm"><Expand className="h-4 w-4" />Ampliar</span>
                    </button>
                  </CarouselItem>
                ))}
              </CarouselContent>
              {images.length > 1 && <><CarouselPrevious aria-label="Foto anterior" className="left-3" /><CarouselNext aria-label="Próxima foto" className="right-3" /></>}
            </Carousel>
            <p className="text-sm text-muted-foreground">Use as setas ou deslize para navegar. Clique na foto para ampliar.</p>
            <div className="flex gap-2 overflow-x-auto pb-2" aria-label="Miniaturas das fotos">
              {images.map((image: any, index: number) => <button key={image.id ?? image.image_url} aria-label={`Ver foto ${index + 1}`} aria-current={selected === index ? "true" : undefined} onClick={() => api?.scrollTo(index)} className={`shrink-0 overflow-hidden rounded border-2 ${selected === index ? "border-primary" : "border-transparent"}`}><img src={image.image_url} alt={`Miniatura ${index + 1}`} width={96} height={72} loading="lazy" className="h-16 w-20 object-cover" /></button>)}
            </div>
          </section>
        ) : (
          <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
            <ImageIcon className="h-8 w-8" />
            Nenhuma foto foi anexada a esta vistoria ainda.
          </div>
        )}
        {!isLoading && !error && data && videos.length > 0 && <section aria-label="Vídeos do imóvel" className="space-y-4 border-t pt-6">
          <h2 className="text-lg font-semibold">Vídeos</h2>
          <div className="grid gap-4 md:grid-cols-2">{videos.map((url, index) => {
            const embed = galleryVideoEmbed(url);
            return <article key={url} className="overflow-hidden rounded-lg border bg-card p-3">
              <h3 className="mb-3 text-sm font-medium">Vídeo {index + 1}</h3>
              {embed ? <iframe title={`Vídeo ${index + 1} do imóvel`} src={embed} loading="lazy" allowFullScreen className="aspect-video w-full rounded" /> : <video aria-label={`Vídeo ${index + 1} do imóvel`} controls playsInline preload="none" src={url} className="aspect-video w-full rounded bg-muted" />}
              <Button variant="ghost" size="sm" asChild className="mt-2"><a href={url} target="_blank" rel="noreferrer"><ExternalLink className="mr-2 h-4 w-4" />Abrir vídeo</a></Button>
            </article>;
          })}</div>
        </section>}
        <Dialog open={expanded !== null} onOpenChange={(open) => { if (!open) setExpanded(null); }}>
          <DialogContent className="h-[95dvh] w-[96vw] max-w-none grid-rows-[auto_minmax(0,1fr)_auto] p-4 sm:rounded-lg" onKeyDown={(event) => {
            if (expanded === null) return;
            if (event.key === "ArrowRight") { event.preventDefault(); setExpanded((expanded + 1) % images.length); }
            if (event.key === "ArrowLeft") { event.preventDefault(); setExpanded((expanded - 1 + images.length) % images.length); }
          }}>
            <div className="pr-8"><DialogTitle>Foto {(expanded ?? 0) + 1} de {images.length}</DialogTitle><DialogDescription>Use as setas para navegar e Fechar imagem ou Esc para sair.</DialogDescription></div>
            {expanded !== null && images[expanded] && <img src={images[expanded].image_url} alt={`Foto ${expanded + 1} ampliada`} width={1600} height={1200} className="h-full min-h-0 w-full object-contain" />}
            <div className="flex items-center justify-center gap-3">
              {images.length > 1 && <Button variant="outline" aria-label="Foto anterior ampliada" onClick={() => setExpanded(((expanded ?? 0) - 1 + images.length) % images.length)}><ChevronLeft className="h-4 w-4" /></Button>}
              <DialogClose asChild><Button variant="outline">Fechar imagem</Button></DialogClose>
              {images.length > 1 && <Button variant="outline" aria-label="Próxima foto ampliada" onClick={() => setExpanded(((expanded ?? 0) + 1) % images.length)}><ChevronRight className="h-4 w-4" /></Button>}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </main>
  );
}
