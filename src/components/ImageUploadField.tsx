import { FolderOpen, ImagePlus, Loader2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { formatBytes, isMediaUrl, toMediaUrl } from '../lib/imageUpload';
import { adminFetchMediaAssets, adminUploadMediaAsset } from '../lib/storeService';
import { MediaAssetRecord } from '../types/store';
import { ProductImage } from './ProductImage';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  uploadedByEmail: string;
  required?: boolean;
  allowClear?: boolean;
  maxDimension?: number;
  presets?: { label: string; url: string }[];
  placeholder?: string;
  previewAspect?: 'square' | 'wide';
  onUploaded?: (asset: MediaAssetRecord) => void;
  onError?: (message: string) => void;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  uploadedByEmail,
  required = false,
  allowClear = false,
  maxDimension = 1000,
  presets,
  placeholder = 'https://... or upload from device',
  previewAspect = 'square',
  onUploaded,
  onError,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryItems, setLibraryItems] = useState<MediaAssetRecord[]>([]);
  const [lastDimensions, setLastDimensions] = useState<{ w: number; h: number } | null>(null);

  const reportError = (msg: string) => {
    setLocalError(msg);
    onError?.(msg);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setLocalError(null);
    setUploading(true);
    try {
      const asset = await adminUploadMediaAsset({
        file,
        uploadedByEmail,
        maxDimension,
      });
      onChange(toMediaUrl(asset.id));
      setLastDimensions({ w: asset.width, h: asset.height });
      onUploaded?.(asset);
      setLibraryItems((prev) => [asset, ...prev.filter((item) => item.id !== asset.id)]);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not upload image. Please try another file.';
      reportError(msg);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const toggleLibrary = async () => {
    if (libraryOpen) {
      setLibraryOpen(false);
      return;
    }
    setLibraryOpen(true);
    setLibraryLoading(true);
    setLocalError(null);
    try {
      const assets = await adminFetchMediaAssets();
      setLibraryItems(assets);
    } catch {
      reportError('Could not load Media Library.');
    } finally {
      setLibraryLoading(false);
    }
  };

  const isPresetValue = Boolean(presets && presets.some((p) => p.url === value));

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs text-[#56605A]">
          {label}
          {required ? ' *' : ''}
        </label>
        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 font-medium text-[#1B3B2F] hover:underline disabled:opacity-50 cursor-pointer"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ImagePlus className="w-3.5 h-3.5" />
            )}
            <span>{uploading ? 'Uploading…' : 'Upload from Device'}</span>
          </button>
          <button
            type="button"
            onClick={toggleLibrary}
            className="inline-flex items-center gap-1.5 text-[#56605A] hover:text-[#1A211D] cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>{libraryOpen ? 'Hide Library' : 'Media Library'}</span>
          </button>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {/* Preview + Dropzone + Controls */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
        className={`flex flex-col sm:flex-row gap-3 p-3 border transition-colors ${
          dragOver
            ? 'border-[#1B3B2F] bg-[#EBF0ED]/50'
            : 'border-[#E2DFD6] bg-[#FAF9F6]'
        }`}
      >
        <div
          className={`shrink-0 bg-white border border-[#E2DFD6] overflow-hidden relative flex items-center justify-center p-1 ${
            previewAspect === 'wide' ? 'w-full sm:w-44 min-h-[96px] max-h-40' : 'w-full sm:w-36 min-h-[96px] max-h-40'
          }`}
        >
          {value ? (
            <ProductImage
              src={value}
              alt={label}
              className="max-w-full max-h-36 w-auto h-auto object-contain block"
              title="Preview"
            />
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="w-full h-full min-h-[88px] flex flex-col items-center justify-center text-[11px] text-[#56605A] hover:text-[#1B3B2F] cursor-pointer px-2 text-center"
            >
              <ImagePlus className="w-4 h-4 mb-1 opacity-70" />
              <span>Drop image or click</span>
            </button>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          {presets && presets.length > 0 && (
            <select
              value={isPresetValue ? value : ''}
              onChange={(e) => {
                if (e.target.value) onChange(e.target.value);
              }}
              aria-label="Choose studio image preset"
              className="w-full h-9 px-2.5 text-xs bg-white border border-[#E2DFD6]"
            >
              <option value="">Uploaded image / custom URL below</option>
              {presets.map((p) => (
                <option key={p.url} value={p.url}>
                  Preset: {p.label}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-2">
            <input
              type="text"
              required={required}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              className="flex-1 min-w-0 h-9 px-2.5 text-xs bg-white border border-[#E2DFD6]"
            />
            {allowClear && value && (
              <button
                type="button"
                onClick={() => onChange('')}
                aria-label="Clear image"
                className="h-9 px-2.5 border border-[#E2DFD6] bg-white text-[#56605A] hover:text-[#7F1D1D] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <p className="text-[11px] text-[#56605A]">
            {isMediaUrl(value)
              ? `Using uploaded image from Media Library${lastDimensions ? ` (${lastDimensions.w}×${lastDimensions.h} px — original ratio preserved)` : ' (original ratio preserved)'}.`
              : 'Upload JPG, PNG, or WebP from your computer or phone (original aspect ratio preserved, auto-compressed for fast loading).'}
          </p>
        </div>
      </div>

      {localError && (
        <p className="text-xs text-[#7F1D1D]">{localError}</p>
      )}

      {/* Inline Media Library Picker */}
      {libraryOpen && (
        <div className="border border-[#E2DFD6] bg-white p-3 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#1A211D]">Select an uploaded image</span>
            <button
              type="button"
              onClick={() => setLibraryOpen(false)}
              className="text-[#56605A] hover:text-[#1A211D] cursor-pointer"
            >
              Close
            </button>
          </div>
          {libraryLoading ? (
            <p className="text-xs text-[#56605A] py-4 text-center">Loading uploaded images…</p>
          ) : libraryItems.length === 0 ? (
            <p className="text-xs text-[#56605A] py-4 text-center">
              No uploaded images yet. Click “Upload from Device” above to add one.
            </p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-56 overflow-y-auto">
              {libraryItems.map((asset) => {
                const refUrl = toMediaUrl(asset.id);
                const selected = value === refUrl;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => {
                      onChange(refUrl);
                      setLibraryOpen(false);
                    }}
                    className={`group text-left border transition-colors overflow-hidden cursor-pointer ${
                      selected
                        ? 'border-[#1B3B2F] ring-1 ring-[#1B3B2F]'
                        : 'border-[#E2DFD6] hover:border-[#1B3B2F]'
                    }`}
                  >
                    <div className="aspect-square bg-white p-1 flex items-center justify-center overflow-hidden">
                      <img
                        src={asset.dataUrl}
                        alt={asset.name}
                        className="max-w-full max-h-full w-auto h-auto object-contain"
                      />
                    </div>
                    <div className="px-1.5 py-1 text-[10px] text-[#56605A] truncate tabular-nums">
                      {asset.width}×{asset.height} · {formatBytes(asset.sizeBytes)}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
