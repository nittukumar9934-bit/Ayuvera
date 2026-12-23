import { type User } from 'firebase/auth';
import { Camera, Loader2, Star, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { signInWithGoogle } from '../lib/firebase';
import {
  deleteProductReview,
  fetchProductReviews,
  submitProductReview,
} from '../lib/storeService';
import { Product, ProductReviewRecord } from '../types/store';

interface ProductReviewsSectionProps {
  product: Product;
  user: User | null;
  isAdmin?: boolean;
  onReviewsUpdated?: (reviews: ProductReviewRecord[]) => void;
}

function formatReviewDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function ProductReviewsSection({
  product,
  user,
  isAdmin = false,
  onReviewsUpdated,
}: ProductReviewsSectionProps) {
  const [reviews, setReviews] = useState<ProductReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Submission form state
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [authorName, setAuthorName] = useState(user?.displayName || '');
  const [comment, setComment] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<{ src: string; alt: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (user?.displayName && !authorName) {
      setAuthorName(user.displayName);
    }
  }, [user, authorName]);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchProductReviews(product.id);
      setReviews(list);
      onReviewsUpdated?.(list);
    } finally {
      setLoading(false);
    }
  }, [product.id, onReviewsUpdated]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  const handleSelectPhoto = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setNotice({ kind: 'err', text: 'Please choose a JPG, PNG, or WebP photo.' });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setNotice({ kind: 'err', text: 'Photo must be smaller than 10 MB before compression.' });
      return;
    }
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
    setNotice(null);
  };

  const clearPhoto = () => {
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(null);
    setPhotoPreviewUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!comment.trim() || comment.trim().length < 5) {
      setNotice({ kind: 'err', text: 'Please write a short review (at least 5 characters).' });
      return;
    }
    setSubmitting(true);
    setNotice(null);
    try {
      const created = await submitProductReview({
        user,
        product,
        authorName: authorName.trim() || user.displayName || 'Customer',
        rating,
        comment: comment.trim(),
        photoFile,
      });
      setReviews((prev) => {
        const next = [created, ...prev];
        onReviewsUpdated?.(next);
        return next;
      });
      setComment('');
      setRating(5);
      clearPhoto();
      setNotice({ kind: 'ok', text: 'Thank you — your review and photo are now live.' });
    } catch (err) {
      setNotice({
        kind: 'err',
        text:
          err instanceof Error && !err.message.startsWith('{')
            ? err.message
            : 'Could not submit your review. Please make sure your Google email is verified and try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (reviewId: string) => {
    try {
      await deleteProductReview(reviewId);
      setReviews((prev) => {
        const next = prev.filter((r) => r.id !== reviewId);
        onReviewsUpdated?.(next);
        return next;
      });
      setConfirmDeleteId(null);
    } catch {
      setNotice({ kind: 'err', text: 'Could not delete review.' });
    }
  };

  const avgRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : product.rating;
  const activeStars = hoverRating ?? rating;

  return (
    <section className="max-w-5xl mx-auto px-6 md:px-10 py-14 lg:py-20 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2DFD6]">
        <div>
          <p className="text-xs text-[#56605A] mb-2">Customer Feedback</p>
          <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#1A211D]">
            Reviews for {product.name}
          </h2>
        </div>
        <div className="flex items-center gap-2 text-sm tabular-nums">
          <div className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`w-4 h-4 ${
                  star <= Math.round(avgRating)
                    ? 'fill-[#8A6D3B] text-[#8A6D3B]'
                    : 'text-[#D6D2C7]'
                }`}
              />
            ))}
          </div>
          <span className="font-semibold text-[#1A211D]">{avgRating.toFixed(1)}</span>
          <span className="text-xs text-[#56605A]">
            ({reviews.length} customer {reviews.length === 1 ? 'review' : 'reviews'})
          </span>
        </div>
      </div>

      {/* Write a Review Card */}
      <div className="bg-white border border-[#E2DFD6] p-6 sm:p-8">
        <h3 className="font-display text-2xl text-[#1A211D] mb-1">Share Your Experience</h3>
        <p className="text-xs sm:text-sm text-[#56605A] mb-5">
          Leave a star rating, write your feedback, and optionally attach a photo from your device.
        </p>

        {!user ? (
          <div className="bg-[#FAF9F6] border border-[#E2DFD6] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-[#56605A]">
              Sign in with Google to submit a verified review and upload a photo.
            </p>
            <button
              type="button"
              onClick={() => signInWithGoogle().catch(() => {})}
              className="px-5 py-2.5 bg-[#1B3B2F] text-[#FAF9F6] text-xs font-medium hover:bg-[#142D24] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#56605A] mb-1.5">Your Rating *</label>
                <div
                  className="inline-flex items-center gap-1 h-10 px-3 bg-[#FAF9F6] border border-[#E2DFD6]"
                  onMouseLeave={() => setHoverRating(null)}
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverRating(star)}
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} out of 5`}
                      className="p-0.5 cursor-pointer"
                    >
                      <Star
                        className={`w-5 h-5 transition-colors ${
                          star <= activeStars
                            ? 'fill-[#8A6D3B] text-[#8A6D3B]'
                            : 'text-[#C8C3B6]'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-xs font-medium text-[#1A211D] tabular-nums">
                    {rating}/5
                  </span>
                </div>
              </div>

              <div>
                <label htmlFor="review-author" className="block text-xs text-[#56605A] mb-1.5">
                  Your Name *
                </label>
                <input
                  id="review-author"
                  type="text"
                  required
                  maxLength={80}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6] focus:outline-none focus:border-[#1B3B2F]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="review-comment" className="block text-xs text-[#56605A] mb-1.5">
                Your Review *
              </label>
              <textarea
                id="review-comment"
                required
                rows={4}
                maxLength={1000}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Tell other customers how this product worked for you..."
                className="w-full p-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6] focus:outline-none focus:border-[#1B3B2F] resize-y"
              />
            </div>

            {/* Optional Photo Upload */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  className="hidden"
                  onChange={(e) => handleSelectPhoto(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 px-3.5 border border-[#E2DFD6] bg-[#FAF9F6] hover:border-[#1B3B2F] text-xs font-medium text-[#1A211D] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-[#1B3B2F]" />
                  <span>{photoFile ? 'Change Photo' : 'Add Photo (Optional)'}</span>
                </button>
                <span className="text-[11px] text-[#56605A]">
                  JPG, PNG, or WebP · auto-compressed for fast display
                </span>
              </div>

              {photoPreviewUrl && (
                <div className="relative inline-block border border-[#E2DFD6] bg-white p-1 max-w-full">
                  <img
                    src={photoPreviewUrl}
                    alt="Selected review photo preview"
                    className="max-w-full sm:max-w-[260px] max-h-60 w-auto h-auto object-contain block"
                  />
                  <button
                    type="button"
                    onClick={clearPhoto}
                    aria-label="Remove selected photo"
                    className="absolute top-1 right-1 w-6 h-6 bg-[#182B23]/85 text-white flex items-center justify-center hover:bg-[#7F1D1D] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {notice && (
              <p
                className={`text-xs font-medium ${
                  notice.kind === 'ok' ? 'text-[#1B3B2F]' : 'text-[#7F1D1D]'
                }`}
              >
                {notice.text}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="h-11 px-6 bg-[#1B3B2F] text-[#FAF9F6] text-sm font-medium hover:bg-[#142D24] disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? 'Submitting Review…' : 'Post Review'}</span>
            </button>
          </form>
        )}
      </div>

      {/* Reviews List */}
      {loading ? (
        <p className="text-sm text-[#56605A] py-4">Loading customer reviews…</p>
      ) : reviews.length === 0 ? (
        <p className="text-sm text-[#56605A] py-4">
          No written reviews yet for {product.name}. Be the first to share your feedback and photo above.
        </p>
      ) : (
        <div className="divide-y divide-[#E2DFD6] border-t border-b border-[#E2DFD6]">
          {reviews.map((review) => {
            const canDelete = Boolean(user && (isAdmin || user.uid === review.userId));
            return (
              <article key={review.id} className="py-6 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#1A211D]">
                        {review.authorName}
                      </span>
                      <span className="text-xs text-[#56605A]">
                        · {formatReviewDate(review.createdAtIso)}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5 mt-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-3.5 h-3.5 ${
                            star <= review.rating
                              ? 'fill-[#8A6D3B] text-[#8A6D3B]'
                              : 'text-[#D6D2C7]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {canDelete && (
                    <div className="flex items-center gap-2 text-xs">
                      {confirmDeleteId === review.id ? (
                        <>
                          <span className="text-[#7F1D1D]">Delete?</span>
                          <button
                            type="button"
                            onClick={() => handleDelete(review.id)}
                            className="font-semibold text-[#7F1D1D] hover:underline cursor-pointer"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-[#56605A] hover:underline cursor-pointer"
                          >
                            No
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(review.id)}
                          aria-label="Delete review"
                          className="text-[#56605A] hover:text-[#7F1D1D] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <p className="text-sm text-[#36403B] leading-relaxed whitespace-pre-line">
                  {review.comment}
                </p>

                {review.photoDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxPhoto({
                        src: review.photoDataUrl,
                        alt: `Review photo by ${review.authorName}`,
                      })
                    }
                    className="block border border-[#E2DFD6] bg-white p-1 max-w-full overflow-hidden hover:border-[#1B3B2F] transition-colors cursor-pointer"
                  >
                    <img
                      src={review.photoDataUrl}
                      alt={`Review photo by ${review.authorName}`}
                      className="max-w-full sm:max-w-[260px] max-h-56 w-auto h-auto object-contain block"
                    />
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Photo Lightbox */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxPhoto(null)}
            aria-label="Close review photo"
            className="absolute top-4 right-4 w-10 h-10 bg-white/95 text-[#1A211D] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxPhoto.src}
            alt={lightboxPhoto.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[82vh] object-contain bg-white"
          />
        </div>
      )}
    </section>
  );
}
