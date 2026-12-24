"use client";

import { useEffect, useState } from "react";
import { saveFile } from "@/lib/backup";

export type Card = { make: () => Promise<Blob>; name: string; alt: string };

export function Preview({ make, name, alt, personal = false }: Card & { personal?: boolean }) {
  const [image, setImage] = useState<{ url: string; file: File; native: boolean }>();
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    let url = "";
    make().then(blob => {
      if (!active) return;
      const file = new File([blob], name, { type: "image/png" });
      url = URL.createObjectURL(file);
      const native = !personal && !!navigator.canShare?.({ files: [file] });
      setImage({ url, file, native });
    }).catch(() => {
      if (active) setMessage("This browser could not draw the card. Please try another browser.");
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [make, name, personal]);

  async function share(file: File) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) {
        setMessage("Sharing is unavailable. Save the PNG instead.");
      }
    }
  }

  return (
    <div className="gs-preview">
      {image ? <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image.url} alt={alt} />
        <div className="gs-actions">
          <button type="button" className="gs-btn gs-gold" onClick={() => saveFile(image.file, name)}>
            {personal ? "Save detailed PNG" : "Save PNG"}
          </button>
          {image.native && <button type="button" className="gs-btn" onClick={() => share(image.file)}>Share image</button>}
          {!personal && <button type="button" className="gs-btn" onClick={async () => {
            try {
              await navigator.clipboard.writeText(window.location.origin + "/wrapped");
              setMessage("Copied the blank card maker link. Your numbers stay here.");
            } catch {
              setMessage("Copy this link: " + window.location.origin + "/wrapped");
            }
          }}>Copy tool link</button>}
        </div>
      </> : !message && <p role="status">Drawing the card…</p>}
      {message && <p role="status">{message}</p>}
    </div>
  );
}

/** Named images must be explicitly requested and can only be saved locally. */
export function SharePreview({ label, anonymous, detailed }: {
  label: string; anonymous: Card; detailed?: Card;
}) {
  const [open, setOpen] = useState(false);
  const [personal, setPersonal] = useState(false);
  return <section className="gs-sharing">
    <button type="button" className="gs-btn" aria-expanded={open} onClick={() => {
      setPersonal(false);
      setOpen(!open);
    }}>{open ? "Close preview" : label}</button>
    {open && <div className="mt-3 space-y-3">
      {detailed && <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={personal} onChange={e => setPersonal(e.target.checked)} />
        Include private details in my download
      </label>}
      <p className="text-sm" style={{ color: personal ? "#ffa596" : "#b4b2d2" }}>
        {personal ? "This image may reveal companies, roles, dates or personal notes. Keep it private."
          : "Names, roles, exact dates and personal notes are hidden. Check the image before sharing."}
      </p>
      <Preview key={String(personal)} {...(personal && detailed ? detailed : anonymous)} personal={personal} />
    </div>}
  </section>;
}
