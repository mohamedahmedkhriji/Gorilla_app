import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFeedPaginationResult,
  canViewerAccessBlogPost,
  clampBlogLimit,
  mapBlogCommentRow,
  mapBlogPostRow,
  normalizeBlogMediaUrl,
  normalizeBlogReactionType,
  toUnixSecondsCursor,
} from './communityService.js';

test('toUnixSecondsCursor converts ISO dates independently of server session timezone', () => {
  assert.equal(toUnixSecondsCursor('2026-08-18T20:01:31.000Z'), 1787083291);
  assert.equal(toUnixSecondsCursor(''), null);
  assert.equal(toUnixSecondsCursor('not-a-date'), null);
});

test('canViewerAccessBlogPost enforces women_only privacy consistently', () => {
  const womenPost = { id: 10, user_id: 22, women_only: 1 };
  const publicPost = { id: 11, user_id: 22, women_only: 0 };

  assert.equal(canViewerAccessBlogPost(publicPost, 99, false), true);
  assert.equal(canViewerAccessBlogPost(womenPost, 99, false), false);
  assert.equal(canViewerAccessBlogPost(womenPost, 22, false), true);
  assert.equal(canViewerAccessBlogPost(womenPost, 99, true), true);
  assert.equal(canViewerAccessBlogPost(null, 99, true), false);
});

test('buildFeedPaginationResult uses limit+1 lookahead so exact multiples do not trigger false hasMore', () => {
  const exactTwoRows = [
    { id: 5, created_at: '2026-11-30T10:00:00Z' },
    { id: 4, created_at: '2026-11-30T09:00:00Z' },
  ];
  const exactPage = buildFeedPaginationResult(exactTwoRows, 2);
  assert.equal(exactPage.hasMore, false);
  assert.equal(exactPage.nextCursor, null);
  assert.equal(exactPage.rows.length, 2);

  const threeRows = [...exactTwoRows, { id: 3, created_at: '2026-11-30T08:00:00Z' }];
  const hasMorePage = buildFeedPaginationResult(threeRows, 2);
  assert.equal(hasMorePage.hasMore, true);
  assert.equal(hasMorePage.rows.length, 2);
  assert.deepEqual(hasMorePage.nextCursor, {
    cursorCreatedAt: '2026-11-30T09:00:00.000Z',
    cursorId: 4,
  });
});

test('reaction, media extraction, and row mappers handle inputs safely', () => {
  assert.equal(normalizeBlogReactionType(' FIRE '), 'fire');
  assert.equal(normalizeBlogReactionType('invalid'), null);
  assert.equal(clampBlogLimit('999', 20, 60), 60);
  assert.equal(normalizeBlogMediaUrl('<img src="https://example.com/a.jpg&amp;v=1" />'), 'https://example.com/a.jpg&v=1');

  const mappedPost = mapBlogPostRow({
    id: 1,
    user_id: 4,
    author_name: 'Alex',
    category: 'Training',
    description: 'Bench PR',
    media_type: 'image',
    media_url: '/api/media/assets/blogs/test.jpg',
    women_only: 0,
    created_at: '2026-11-30T10:00:00Z',
    love_count: 3,
    fire_count: 2,
    power_count: 1,
    wow_count: 0,
    reactions_total: 6,
    likes_count: 6,
    views_count: 12,
    comments_count: 4,
    reaction_by_viewer: 'fire',
    liked_by_viewer: 1,
  });
  assert.equal(mappedPost.metrics.reactionsTotal, 6);
  assert.equal(mappedPost.reactionByMe, 'fire');
  assert.equal(mappedPost.likedByMe, true);

  const mappedComment = mapBlogCommentRow({
    id: 9,
    post_id: 1,
    user_id: 7,
    author_name: 'Sam',
    comment_text: 'Strong lift!',
    created_at: '2026-11-30T10:05:00Z',
  });
  assert.equal(mappedComment.text, 'Strong lift!');
  assert.equal(mappedComment.postId, 1);
});
