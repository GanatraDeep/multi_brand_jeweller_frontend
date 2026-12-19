import type { StoredImage } from '@jeweller/api';
import { ArrowLeft, ArrowRight, ImagePlus, Link2, Star, Trash2, UploadCloud } from 'lucide-react';
import { type ClipboardEvent, type DragEvent, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { cx, Spinner } from './ui';

const kb = (n: number) =>
  n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

function reportSaving(images: StoredImage[]) {
  const before = images.reduce((s, i) => s + i.originalBytes, 0);
  const after = images.reduce((s, i) => s + i.bytes, 0);
  toast.success(
    images.length === 1
      ? `Image saved as WebP: ${kb(before)} → ${kb(after)}`
      : `${images.length} images saved as WebP: ${kb(before)} → ${kb(after)}`,
  );
}

/**
 * Add images from the device (pick, drag and drop, or paste) or from a public link.
 * The server converts everything to compressed WebP and returns its own URLs.
 */
export function ImageUploader({
  onAdded,
  multiple = true,
  compact,
}: {
  onAdded: (urls: string[]) => void;
  multiple?: boolean;
  compact?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const [link, setLink] = useState('');
  const [dragging, setDragging] = useState(false);

  const uploadFiles = async (files: File[]) => {
    const images = files
      .filter((f) => f.type.startsWith('image/') || /\.(heic|heif|avif)$/i.test(f.name))
      .slice(0, multiple ? 20 : 1);
    if (!images.length) {
      toast.error('Choose an image file');
      return;
    }
    setBusy((b) => b + images.length);
    const done: StoredImage[] = [];
    await Promise.all(
      images.map(async (f) => {
        try {
          done.push(await api.media.upload(f, f.name));
        } catch (e) {
          toast.error(`${f.name}: ${e instanceof Error ? e.message : 'upload failed'}`);
        } finally {
          setBusy((b) => b - 1);
        }
      }),
    );
    if (done.length) {
      onAdded(done.map((d) => d.url));
      reportSaving(done);
    }
  };

  const importLink = async () => {
    const urls = link
      .split(/\s+/)
      .filter((u) => /^https?:\/\//.test(u))
      .slice(0, multiple ? 20 : 1);
    if (!urls.length) {
      toast.error('Paste a link starting with http:// or https://');
      return;
    }
    setLink('');
    setBusy((b) => b + urls.length);
    const done: StoredImage[] = [];
    for (const u of urls) {
      try {
        done.push(await api.media.importUrl(u));
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Could not import that link');
      } finally {
        setBusy((b) => b - 1);
      }
    }
    if (done.length) {
      onAdded(done.map((d) => d.url));
      reportSaving(done);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void uploadFiles([...e.dataTransfer.files]);
  };
  const onPaste = (e: ClipboardEvent) => {
    const files = [...e.clipboardData.files];
    if (files.length) {
      e.preventDefault();
      void uploadFiles(files);
    }
  };

  return (
    <div className="space-y-2" onPaste={onPaste}>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cx(
          'flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 text-center transition',
          compact ? 'py-4' : 'py-7',
          dragging ? 'border-gold-400 bg-gold-50' : 'border-ink-200 bg-ivory hover:border-gold-300 hover:bg-gold-50/50',
        )}
      >
        {busy > 0 ? <Spinner className="size-5 text-gold-600" /> : <UploadCloud className="size-6 text-gold-600" />}
        <span className="text-sm font-medium text-ink-800">
          {busy > 0
            ? `Uploading ${busy}…`
            : multiple
              ? 'Drop images here, or click to choose'
              : 'Drop an image, or click to choose'}
        </span>
        {!compact && (
          <span className="text-xs text-ink-400">
            Any size. JPG, PNG, HEIC, WebP… converted to compressed WebP automatically.
          </span>
        )}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*,.heic,.heif,.avif"
        multiple={multiple}
        hidden
        onChange={(e) => {
          void uploadFiles([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Link2 className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
          <input
            className="input pl-9"
            placeholder="…or paste a public image link"
            aria-label="Image link"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void importLink();
              }
            }}
          />
        </div>
        <button type="button" className="btn-secondary" disabled={!link || busy > 0} onClick={() => void importLink()}>
          <ImagePlus className="size-4" /> Import
        </button>
      </div>
    </div>
  );
}

/** Ordered image list: first image is the cover. Reorder, make cover, remove, add more. */
export function ImageGalleryEditor({ images, onChange }: { images: string[]; onChange: (urls: string[]) => void }) {
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= images.length) return;
    const next = [...images];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-4">
      {images.length > 0 && (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {images.map((url, i) => (
            <div
              key={url}
              className="group relative aspect-square overflow-hidden rounded-xl bg-ink-100 ring-1 ring-ink-200"
            >
              <img src={url} alt="" className="size-full object-cover" />
              {i === 0 && (
                <span className="absolute top-1.5 left-1.5 rounded-md bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold">
                  Cover
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-black/60 to-transparent p-1.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                <div className="flex gap-1">
                  <IconBtn label="Move left" disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowLeft className="size-3.5" />
                  </IconBtn>
                  <IconBtn label="Move right" disabled={i === images.length - 1} onClick={() => move(i, 1)}>
                    <ArrowRight className="size-3.5" />
                  </IconBtn>
                </div>
                <div className="flex gap-1">
                  {i > 0 && (
                    <IconBtn label="Make cover" onClick={() => onChange([url, ...images.filter((u) => u !== url)])}>
                      <Star className="size-3.5" />
                    </IconBtn>
                  )}
                  <IconBtn label="Remove image" onClick={() => onChange(images.filter((u) => u !== url))}>
                    <Trash2 className="size-3.5" />
                  </IconBtn>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <ImageUploader
        compact={images.length > 0}
        onAdded={(urls) => onChange([...images, ...urls.filter((u) => !images.includes(u))])}
      />
    </div>
  );
}

function IconBtn({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-7 items-center justify-center rounded-md bg-white/90 text-ink-800 hover:bg-white disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/** One image (category cover, brand logo): preview with replace and remove. */
export function SingleImageField({
  value,
  onChange,
  round,
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  round?: boolean;
}) {
  if (!value) return <ImageUploader multiple={false} compact onAdded={(urls) => onChange(urls[0] ?? null)} />;
  return (
    <div className="flex items-center gap-4">
      <img
        src={value}
        alt=""
        className={cx('size-20 bg-ink-100 object-cover ring-1 ring-ink-200', round ? 'rounded-2xl' : 'rounded-xl')}
      />
      <div className="flex flex-col gap-2">
        <button type="button" className="btn-secondary h-9" onClick={() => onChange(null)}>
          <Trash2 className="size-4" /> Remove
        </button>
      </div>
    </div>
  );
}
