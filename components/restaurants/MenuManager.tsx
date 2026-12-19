"use client";

import Image from "next/image";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { BookOpen, ExternalLink, FileText, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { getApiErrorMessage, RestaurantItem, restaurantApi } from "@/lib/api";
import { menuAccept, menuFileError } from "@/lib/menu-file";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

/** Upload, view, replace and remove a restaurant's menu (one PDF or one image). */
export function MenuManager({
  restaurant,
  onUpdated,
}: {
  restaurant: RestaurantItem;
  onUpdated: (restaurant: RestaurantItem) => void;
}) {
  const [open, setOpen] = useState(false);
  const menu = restaurant.menu;

  const uploadMutation = useMutation({
    mutationFn: (file: File) => restaurantApi.uploadMenu(restaurant._id, file),
    onSuccess: (updated) => {
      onUpdated(updated);
      toast.success(menu ? "Speisekarte ersetzt" : "Speisekarte hochgeladen");
    },
    onError: (error: unknown) =>
      toast.error(getApiErrorMessage(error, "Speisekarte konnte nicht hochgeladen werden")),
  });

  const deleteMutation = useMutation({
    mutationFn: () => restaurantApi.deleteMenu(restaurant._id),
    onSuccess: (updated) => {
      onUpdated(updated);
      toast.success("Speisekarte entfernt");
    },
    onError: (error: unknown) =>
      toast.error(getApiErrorMessage(error, "Speisekarte konnte nicht entfernt werden")),
  });

  const busy = uploadMutation.isPending || deleteMutation.isPending;

  const selectFile = (file?: File) => {
    if (!file) return;
    const error = menuFileError(file);
    if (error) {
      toast.error(error);
      return;
    }
    uploadMutation.mutate(file);
  };

  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
        <span className="inline-flex items-center">
          <BookOpen className="mr-1 h-4 w-4" />
          <span>{menu ? "Speisekarte" : "Speisekarte hochladen"}</span>
        </span>
      </Button>

      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        maxWidth="max-w-3xl"
        title="Speisekarte"
        description="Eine Datei pro Restaurant: PDF (bis 10 MB) oder Bild (bis 20 MB). Mehrseitige Speisekarten bitte als PDF hochladen. Nutzer sehen die Speisekarte in der App."
      >
        <div className="space-y-4">
          {menu ? (
            <div className="overflow-hidden rounded-xl border border-[#E3E8EE] bg-slate-50">
              {menu.type === "pdf" ? (
                <iframe
                  src={menu.url}
                  title="Speisekarte (PDF)"
                  className="h-[60vh] w-full bg-white"
                />
              ) : (
                <div className="relative h-[60vh] w-full">
                  <Image
                    src={menu.url}
                    alt="Speisekarte"
                    fill
                    className="object-contain p-2"
                    sizes="(max-width: 768px) 100vw, 768px"
                  />
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E3E8EE] bg-white px-4 py-3 text-xs text-[#4A5568]">
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="h-4 w-4" />
                  {menu.type === "pdf" ? "PDF" : "Bild"}
                  {menu.uploadedAt &&
                    ` · hochgeladen am ${new Date(menu.uploadedAt).toLocaleDateString("de-DE")}`}
                </span>
                <a
                  href={menu.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#0097A7] hover:underline"
                >
                  In neuem Tab öffnen
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-[#CBD5E1] p-8 text-center text-sm text-[#718096]">
              Noch keine Speisekarte hochgeladen.
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            {menu && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  if (window.confirm("Speisekarte wirklich entfernen?")) deleteMutation.mutate();
                }}
              >
                <span className="inline-flex items-center text-red-600">
                  <Trash2 className="mr-1 h-4 w-4" />
                  <span>{deleteMutation.isPending ? "Wird entfernt..." : "Entfernen"}</span>
                </span>
              </Button>
            )}
            <label
              className={`inline-flex cursor-pointer items-center rounded-lg bg-[#0097A7] px-3 py-2 text-sm font-semibold text-white hover:bg-[#00838F] ${
                busy ? "pointer-events-none opacity-60" : ""
              }`}
            >
              <Upload className="mr-1 h-4 w-4" />
              {uploadMutation.isPending
                ? "Wird hochgeladen..."
                : menu
                  ? "Neue Datei hochladen"
                  : "PDF oder Bild auswählen"}
              <input
                type="file"
                accept={menuAccept}
                className="sr-only"
                disabled={busy}
                onChange={(event) => {
                  selectFile(event.target.files?.[0]);
                  event.currentTarget.value = "";
                }}
              />
            </label>
          </div>
        </div>
      </Modal>
    </>
  );
}
