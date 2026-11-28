import { FileText, Image as ImageIcon, Link2, Presentation, PlayCircle, File, StickyNote } from "lucide-react";
import type { ResourceType } from "@/lib/db";

const ICONS = { pdf: FileText, image: ImageIcon, docx: File, pptx: Presentation, link: Link2, youtube: PlayCircle, text: StickyNote };
export const TYPE_LABEL: Record<ResourceType, string> = {
  pdf: "PDF", image: "Image", docx: "Word", pptx: "Slides", link: "Link", youtube: "YouTube", text: "Text",
};

export function TypeIcon({ type, className }: { type: ResourceType; className?: string }) {
  const Icon = ICONS[type];
  return <Icon className={className} />;
}
