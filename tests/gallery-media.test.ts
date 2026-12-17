import { expect, test } from "bun:test";
import { galleryVideoEmbed, isGalleryVideo, safeGalleryMediaUrl } from "../src/lib/gallery-media";

test("separa vídeos das fotos mesmo com parâmetros no link", () => {
  expect(isGalleryVideo("https://example.com/arquivo.MP4?token=abc")).toBe(true);
  expect(isGalleryVideo("https://example.com/foto.jpg")).toBe(false);
});
test("rejeita endereços executáveis e inválidos", () => {
  expect(safeGalleryMediaUrl("javascript:alert(1)")).toBeNull();
  expect(safeGalleryMediaUrl("texto")).toBeNull();
  expect(safeGalleryMediaUrl("https://example.com/video.mp4")).toBe("https://example.com/video.mp4");
});
test("incorpora somente provedores de vídeo reconhecidos", () => {
  expect(galleryVideoEmbed("https://youtu.be/abcdefghijk")).toBe("https://www.youtube-nocookie.com/embed/abcdefghijk");
  expect(galleryVideoEmbed("https://youtube.com.evil.test/watch?v=abcdefghijk")).toBeNull();
  expect(galleryVideoEmbed("https://vimeo.com/123456")).toBe("https://player.vimeo.com/video/123456");
});