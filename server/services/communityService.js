export const BLOG_CATEGORIES = new Set(['Training', 'Nutrition', 'Recovery', 'Mindset']);
export const BLOG_MEDIA_TYPES = new Set(['image', 'video']);
export const BLOG_REACTIONS = new Set(['love', 'fire', 'power', 'wow']);

export const toPositiveInteger = (value) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
};

export const clampBlogLimit = (value, fallback = 20, max = 50) => {
  const parsed = toPositiveInteger(value);
  if (parsed == null) return fallback;
  return Math.min(max, parsed);
};

export const isFemaleGender = (value) => {
  const normalized = String(value || '').trim().toLowerCase();
  return normalized === 'female' || normalized === 'woman' || normalized === 'femme';
};

export const normalizeBlogReactionType = (value) => {
  const normalized = String(value || '').trim().toLowerCase();
  if (!BLOG_REACTIONS.has(normalized)) return null;
  return normalized;
};

export const toIsoTimestamp = (value) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
};

export const toUnixSecondsCursor = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  return Math.floor(date.getTime() / 1000);
};

const decodeHtmlAttributeValue = (value) =>
  String(value || '')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, '\'')
    .replace(/&apos;/gi, '\'')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');

export const normalizeBlogMediaUrl = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return '';

  const srcMatch = raw.match(/<\s*(?:img|video)\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i);
  const extracted = srcMatch ? (srcMatch[1] || srcMatch[2] || srcMatch[3] || '') : raw;

  return decodeHtmlAttributeValue(extracted)
    .trim()
    .replace(/^['"]+|['"]+$/g, '');
};

export const canViewerAccessBlogPost = (post, viewerUserId = 0, viewerIsFemale = false) => {
  if (!post) return false;
  const womenOnly = Number(post.women_only ?? post.womenOnly ?? 0) === 1;
  if (!womenOnly) return true;
  if (viewerIsFemale) return true;
  const ownerId = Number(post.user_id ?? post.userId ?? 0);
  const safeViewerId = Number(viewerUserId || 0);
  return ownerId > 0 && ownerId === safeViewerId;
};

export const mapBlogPostRow = (row) => ({
  id: Number(row.id),
  userId: Number(row.user_id),
  authorName: row.author_name || 'User',
  authorGender: row.author_gender || '',
  womenOnly: Number(row.women_only || 0) === 1,
  avatarUrl: row.avatar_url || '',
  latestCommentAvatarUrl: row.latest_comment_avatar_url || '',
  category: row.category || 'Recovery',
  description: row.description || '',
  mediaType: row.media_type || 'image',
  mediaUrl: normalizeBlogMediaUrl(row.media_url),
  mediaAlt: row.media_alt || 'Post media',
  createdAt: toIsoTimestamp(row.created_at),
  metrics: {
    views: Number(row.views_count || 0),
    likes: Number(row.likes_count || 0),
    reactions: {
      love: Number(row.love_count || 0),
      fire: Number(row.fire_count || 0),
      power: Number(row.power_count || 0),
      wow: Number(row.wow_count || 0),
    },
    reactionsTotal: Number(row.reactions_total ?? row.likes_count ?? 0),
    comments: Number(row.comments_count || 0),
  },
  likedByMe: Number(row.liked_by_viewer || 0) === 1,
  reactionByMe: normalizeBlogReactionType(row.reaction_by_viewer),
});

export const mapBlogCommentRow = (row) => ({
  id: Number(row.id),
  postId: Number(row.post_id),
  userId: Number(row.user_id),
  authorName: row.author_name || 'User',
  avatarUrl: row.avatar_url || '',
  text: row.comment_text || '',
  createdAt: toIsoTimestamp(row.created_at),
});

export const buildFeedPaginationResult = (rows, limit) => {
  const safeLimit = clampBlogLimit(limit, 20, 60);
  const sliced = Array.isArray(rows) ? rows.slice(0, safeLimit) : [];
  const hasMore = Array.isArray(rows) && rows.length > safeLimit;
  const lastRow = sliced[sliced.length - 1] || null;

  return {
    rows: sliced,
    hasMore,
    nextCursor: hasMore && lastRow
      ? {
          cursorCreatedAt: toIsoTimestamp(lastRow.created_at ?? lastRow.createdAt),
          cursorId: Number(lastRow.id),
        }
      : null,
  };
};
