import express from 'express';
import {
  BLOG_CATEGORIES,
  BLOG_MEDIA_TYPES,
  buildFeedPaginationResult,
  canViewerAccessBlogPost,
  clampBlogLimit,
  isFemaleGender,
  mapBlogCommentRow,
  mapBlogPostRow,
  normalizeBlogMediaUrl,
  normalizeBlogReactionType,
  toPositiveInteger,
  toUnixSecondsCursor,
} from '../services/communityService.js';

export const createCommunityRoutes = ({
  pool,
  authMutationRateLimit,
  requireAuth,
  requireUserAccess,
  getProfileImageColumn,
  buildVisibleUserClause,
  buildActiveUserStateClause,
  recomputeUserPointsAndRank,
  NOTIFICATION_TYPES,
  blogPostUploadPoints = 20,
}) => {
  const router = express.Router();

  let communityInfraPromise = null;
  const ensureCommunityInfrastructure = async () => {
    const [userIdColRows] = await pool.execute(
      `SELECT COLUMN_TYPE
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'users'
         AND COLUMN_NAME = 'id'
       LIMIT 1`,
    );
    const userIdColSql = String(userIdColRows[0]?.COLUMN_TYPE || '').toLowerCase().includes('unsigned')
      ? 'INT UNSIGNED'
      : 'INT';

    await pool.execute(
      `CREATE TABLE IF NOT EXISTS blog_posts (
        id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
        user_id ${userIdColSql} NOT NULL,
        category ENUM('Training','Nutrition','Recovery','Mindset') NOT NULL DEFAULT 'Recovery',
        description TEXT NOT NULL,
        media_type ENUM('image','video') NOT NULL DEFAULT 'image',
        media_url LONGTEXT NOT NULL,
        media_alt VARCHAR(255) NULL,
        women_only TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_blog_posts_created_id (created_at, id),
        KEY idx_blog_posts_user (user_id),
        CONSTRAINT fk_blog_posts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB`,
    );

    await pool.execute(
      `CREATE TABLE IF NOT EXISTS blog_post_reactions (
        post_id BIGINT UNSIGNED NOT NULL,
        user_id ${userIdColSql} NOT NULL,
        reaction_type ENUM('love','fire','power','wow') NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (post_id, user_id),
        KEY idx_blog_post_reactions_user (user_id),
        CONSTRAINT fk_blog_post_reactions_post FOREIGN KEY (post_id) REFERENCES blog_posts(id) ON DELETE CASCADE,
        CONSTRAINT fk_blog_post_reactions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB`,
    );

    await pool.execute(
      `CREATE TABLE IF NOT EXISTS blog_post_likes (
        post_id BIGINT UNSIGNED NOT NULL,
        user_id ${userIdColSql} NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (post_id, user_id),
        KEY idx_blog_post_likes_user (user_id),
        CONSTRAINT fk_blog_post_likes_post FOREIGN KEY (post_id) REFERENCES blog_posts(id) ON DELETE CASCADE,
        CONSTRAINT fk_blog_post_likes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB`,
    );

    await pool.execute(
      `CREATE TABLE IF NOT EXISTS blog_post_views (
        post_id BIGINT UNSIGNED NOT NULL,
        user_id ${userIdColSql} NOT NULL,
        view_date DATE NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (post_id, user_id, view_date),
        KEY idx_blog_post_views_post (post_id),
        CONSTRAINT fk_blog_post_views_post FOREIGN KEY (post_id) REFERENCES blog_posts(id) ON DELETE CASCADE,
        CONSTRAINT fk_blog_post_views_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB`,
    );

    await pool.execute(
      `CREATE TABLE IF NOT EXISTS blog_post_comments (
        id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
        post_id BIGINT UNSIGNED NOT NULL,
        user_id ${userIdColSql} NOT NULL,
        comment_text TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        KEY idx_blog_post_comments_post_created (post_id, created_at, id),
        KEY idx_blog_post_comments_user (user_id),
        CONSTRAINT fk_blog_post_comments_post FOREIGN KEY (post_id) REFERENCES blog_posts(id) ON DELETE CASCADE,
        CONSTRAINT fk_blog_post_comments_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB`,
    );
  };

  const ensureCommunityInfrastructureOnce = () => {
    if (!communityInfraPromise) {
      communityInfraPromise = ensureCommunityInfrastructure().catch((error) => {
        communityInfraPromise = null;
        throw error;
      });
    }
    return communityInfraPromise;
  };

  const isViewerFemale = async (viewerUserId, authUser = null) => {
    if (authUser?.gender) {
      return isFemaleGender(authUser.gender);
    }
    const safeId = toPositiveInteger(viewerUserId);
    if (!safeId) return false;
    const [rows] = await pool.query(
      'SELECT gender FROM users WHERE id = ? LIMIT 1',
      [safeId],
    );
    return isFemaleGender(rows[0]?.gender);
  };

  const loadVisiblePostForViewer = async (postId, viewerUserId = 0, authUser = null) => {
    const [rows] = await pool.execute(
      `SELECT bp.id, bp.user_id, COALESCE(bp.women_only, 0) AS women_only
       FROM blog_posts bp
       INNER JOIN users u ON u.id = bp.user_id
       WHERE bp.id = ?
         AND ${buildVisibleUserClause('u')}
       LIMIT 1`,
      [postId],
    );
    if (!rows.length) return { status: 404, error: 'Post not found', post: null };

    const viewerFemale = await isViewerFemale(viewerUserId, authUser);
    if (!canViewerAccessBlogPost(rows[0], viewerUserId, viewerFemale)) {
      return { status: 403, error: 'You do not have permission to access this post', post: null };
    }
    return { status: 200, error: null, post: rows[0] };
  };

  const loadActivePostingUser = async (userId) => {
    const [userRows] = await pool.execute(
      `SELECT
          id,
          name,
          gender,
          banned_until,
          is_active,
          ban_delete_at,
          CASE WHEN ${buildActiveUserStateClause()} THEN 1 ELSE 0 END AS has_active_account
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [userId],
    );
    if (!userRows.length) {
      return { status: 404, error: 'User not found', user: null };
    }
    if (Number(userRows[0]?.has_active_account || 0) === 0) {
      return { status: 403, error: 'Account is inactive', user: null };
    }
    const bannedUntil = userRows[0]?.banned_until ? new Date(userRows[0].banned_until) : null;
    if (bannedUntil && bannedUntil.getTime() > Date.now()) {
      return {
        status: 403,
        error: `You are banned from posting blogs and comments until ${bannedUntil.toISOString()}.`,
        bannedUntil: bannedUntil.toISOString(),
        user: null,
      };
    }
    return { status: 200, error: null, user: userRows[0] };
  };

  const getBlogReactionSummary = async (postId, userId = 0) => {
    const [reactionRows] = await pool.execute(
      `SELECT
         SUM(reaction_type = 'love') AS love_count,
         SUM(reaction_type = 'fire') AS fire_count,
         SUM(reaction_type = 'power') AS power_count,
         SUM(reaction_type = 'wow') AS wow_count,
         COUNT(*) AS reaction_count
       FROM blog_post_reactions
       WHERE post_id = ?`,
      [postId],
    );

    const [legacyLikeRows] = await pool.execute(
      `SELECT COUNT(*) AS legacy_like_count
       FROM blog_post_likes
       WHERE post_id = ?`,
      [postId],
    );

    const legacyLikeCount = Number(legacyLikeRows[0]?.legacy_like_count || 0);
    const loveCount = Number(reactionRows[0]?.love_count || 0) + legacyLikeCount;
    const fireCount = Number(reactionRows[0]?.fire_count || 0);
    const powerCount = Number(reactionRows[0]?.power_count || 0);
    const wowCount = Number(reactionRows[0]?.wow_count || 0);
    const total = Number(reactionRows[0]?.reaction_count || 0) + legacyLikeCount;

    let reactionByViewer = null;
    if (userId) {
      const [viewerReactionRows] = await pool.execute(
        `SELECT reaction_type
         FROM blog_post_reactions
         WHERE post_id = ? AND user_id = ?
         LIMIT 1`,
        [postId, userId],
      );
      reactionByViewer = normalizeBlogReactionType(viewerReactionRows[0]?.reaction_type);

      if (!reactionByViewer) {
        const [viewerLikeRows] = await pool.execute(
          `SELECT 1
           FROM blog_post_likes
           WHERE post_id = ? AND user_id = ?
           LIMIT 1`,
          [postId, userId],
        );
        if (viewerLikeRows.length) reactionByViewer = 'love';
      }
    }

    return {
      total,
      loveCount,
      fireCount,
      powerCount,
      wowCount,
      reactionByViewer,
    };
  };

  const fetchBlogPostById = async (postId, viewerUserId = 0) => {
    const safeViewerUserId = toPositiveInteger(viewerUserId) || 0;
    const profileImageColumn = await getProfileImageColumn();
    const avatarSelect = profileImageColumn ? `COALESCE(u.${profileImageColumn}, '') AS avatar_url` : `'' AS avatar_url`;
    const latestCommentAvatarSelect = profileImageColumn
      ? `(SELECT COALESCE(cu.${profileImageColumn}, '')
          FROM blog_post_comments c2
          INNER JOIN users cu ON cu.id = c2.user_id
          WHERE c2.post_id = bp.id
            AND ${buildVisibleUserClause('cu')}
          ORDER BY c2.created_at DESC, c2.id DESC
          LIMIT 1) AS latest_comment_avatar_url`
      : `'' AS latest_comment_avatar_url`;

    const [rows] = await pool.execute(
      `SELECT
         bp.id,
         bp.user_id,
         bp.category,
         bp.description,
         bp.media_type,
         bp.media_url,
         bp.media_alt,
         COALESCE(bp.women_only, 0) AS women_only,
         bp.created_at,
         u.name AS author_name,
         COALESCE(u.gender, '') AS author_gender,
         ${avatarSelect},
         ${latestCommentAvatarSelect},
         COALESCE(r.love_count, 0) + COALESCE(l.legacy_like_count, 0) AS love_count,
         COALESCE(r.fire_count, 0) AS fire_count,
         COALESCE(r.power_count, 0) AS power_count,
         COALESCE(r.wow_count, 0) AS wow_count,
         COALESCE(r.reaction_count, 0) + COALESCE(l.legacy_like_count, 0) AS reactions_total,
         COALESCE(r.reaction_count, 0) + COALESCE(l.legacy_like_count, 0) AS likes_count,
         COALESCE(v.view_count, 0) AS views_count,
         COALESCE(c.comment_count, 0) AS comments_count,
         COALESCE(ur.reaction_type, CASE WHEN ul.user_id IS NULL THEN NULL ELSE 'love' END) AS reaction_by_viewer,
         CASE WHEN ur.user_id IS NULL AND ul.user_id IS NULL THEN 0 ELSE 1 END AS liked_by_viewer
       FROM blog_posts bp
       INNER JOIN users u ON u.id = bp.user_id
       LEFT JOIN (
         SELECT post_id, COUNT(*) AS legacy_like_count
         FROM blog_post_likes
         GROUP BY post_id
       ) l ON l.post_id = bp.id
       LEFT JOIN (
         SELECT
           post_id,
           SUM(reaction_type = 'love') AS love_count,
           SUM(reaction_type = 'fire') AS fire_count,
           SUM(reaction_type = 'power') AS power_count,
           SUM(reaction_type = 'wow') AS wow_count,
           COUNT(*) AS reaction_count
         FROM blog_post_reactions
         GROUP BY post_id
       ) r ON r.post_id = bp.id
       LEFT JOIN (
         SELECT post_id, COUNT(*) AS view_count
         FROM blog_post_views
         GROUP BY post_id
       ) v ON v.post_id = bp.id
       LEFT JOIN (
         SELECT c.post_id, COUNT(*) AS comment_count
         FROM blog_post_comments c
         INNER JOIN users cu ON cu.id = c.user_id
         WHERE ${buildVisibleUserClause('cu')}
         GROUP BY c.post_id
       ) c ON c.post_id = bp.id
       LEFT JOIN blog_post_reactions ur
         ON ur.post_id = bp.id
        AND ur.user_id = ?
       LEFT JOIN blog_post_likes ul
         ON ul.post_id = bp.id
        AND ul.user_id = ?
       WHERE bp.id = ?
         AND ${buildVisibleUserClause('u')}
       LIMIT 1`,
      [safeViewerUserId, safeViewerUserId, postId],
    );

    if (!rows.length) return null;
    return mapBlogPostRow(rows[0]);
  };

  const resolveRequestUserId = (req) =>
    toPositiveInteger(req.body?.userId ?? req.query?.userId ?? req.authUser?.id);

  const applyViewerPostReaction = async ({
    req,
    postId,
    postOwnerId,
    userId,
    desiredReaction,
    eventKind,
  }) => {
    const [existingReactionRows] = await pool.execute(
      `SELECT reaction_type
       FROM blog_post_reactions
       WHERE post_id = ? AND user_id = ?
       LIMIT 1`,
      [postId, userId],
    );
    const existingReaction = normalizeBlogReactionType(existingReactionRows[0]?.reaction_type);

    const [existingLikeRows] = await pool.execute(
      `SELECT 1
       FROM blog_post_likes
       WHERE post_id = ? AND user_id = ?
       LIMIT 1`,
      [postId, userId],
    );
    const hadAnyPriorReaction = Boolean(existingReaction || existingLikeRows.length > 0);

    let createdNewReaction = false;
    let finalReaction = null;

    if (!desiredReaction) {
      await pool.execute('DELETE FROM blog_post_reactions WHERE post_id = ? AND user_id = ?', [postId, userId]);
      await pool.execute('DELETE FROM blog_post_likes WHERE post_id = ? AND user_id = ?', [postId, userId]);
    } else {
      await pool.execute(
        `INSERT INTO blog_post_reactions (post_id, user_id, reaction_type)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE reaction_type = VALUES(reaction_type), updated_at = NOW()`,
        [postId, userId, desiredReaction],
      );
      await pool.execute('DELETE FROM blog_post_likes WHERE post_id = ? AND user_id = ?', [postId, userId]);
      createdNewReaction = !hadAnyPriorReaction;
      finalReaction = desiredReaction;
    }

    if (createdNewReaction && postOwnerId && postOwnerId !== userId) {
      try {
        const [actorRows] = await pool.execute(
          'SELECT name FROM users WHERE id = ? LIMIT 1',
          [userId],
        );
        const actorName = String(actorRows[0]?.name || '').trim() || 'Someone';
        const isLikeEvent = eventKind === 'like';

        await req.app.locals.notificationService.sendNotification({
          userId: postOwnerId,
          type: NOTIFICATION_TYPES.SOCIAL_ACTIVITY,
          variables: { senderName: actorName, action: isLikeEvent ? 'liked' : 'reacted to' },
          route: `/posts/${postId}`,
          entityType: 'blog_post',
          entityId: postId,
          data: isLikeEvent
            ? { postId, actorUserId: userId, event: 'like' }
            : { postId, actorUserId: userId, event: 'reaction', reaction: finalReaction || 'love' },
          notificationKey: isLikeEvent
            ? `SOCIAL_ACTIVITY:like:${postId}:${userId}`
            : `SOCIAL_ACTIVITY:reaction:${postId}:${userId}:${finalReaction || 'love'}`,
        });
      } catch (notifyError) {
        console.warn('Blog reaction notification insert skipped:', notifyError?.message || notifyError);
      }
    }

    return getBlogReactionSummary(postId, userId);
  };

  router.get('/blogs', requireAuth('user', 'coach', 'gym_owner'), async (req, res) => {
    try {
      await ensureCommunityInfrastructureOnce();
      const authUser = req.authUser;
      const viewerUserId = Number(authUser?.id || 0) || 0;
      const authorId = toPositiveInteger(req.query.authorId);
      const limit = clampBlogLimit(req.query.limit, 20, 60);
      const cursorId = toPositiveInteger(req.query.cursorId);
      const cursorTs = toUnixSecondsCursor(req.query.cursorCreatedAt);

      const profileImageColumn = await getProfileImageColumn();
      const avatarSelect = profileImageColumn ? `COALESCE(u.${profileImageColumn}, '') AS avatar_url` : `'' AS avatar_url`;
      const latestCommentAvatarSelect = profileImageColumn
        ? `(SELECT COALESCE(cu.${profileImageColumn}, '')
            FROM blog_post_comments c2
            INNER JOIN users cu ON cu.id = c2.user_id
            WHERE c2.post_id = bp.id
              AND ${buildVisibleUserClause('cu')}
            ORDER BY c2.created_at DESC, c2.id DESC
            LIMIT 1) AS latest_comment_avatar_url`
        : `'' AS latest_comment_avatar_url`;

      const viewerFemale = await isViewerFemale(viewerUserId, authUser);

      const params = [viewerUserId, viewerUserId];
      const whereParts = [buildVisibleUserClause('u')];

      if (!viewerFemale) {
        whereParts.push('(COALESCE(bp.women_only, 0) = 0 OR bp.user_id = ?)');
        params.push(viewerUserId);
      }

      if (authorId) {
        whereParts.push('bp.user_id = ?');
        params.push(authorId);
      }

      if (cursorTs != null && cursorId) {
        whereParts.push('(UNIX_TIMESTAMP(bp.created_at) < ? OR (UNIX_TIMESTAMP(bp.created_at) = ? AND bp.id < ?))');
        params.push(cursorTs, cursorTs, cursorId);
      } else if (cursorTs != null) {
        whereParts.push('UNIX_TIMESTAMP(bp.created_at) < ?');
        params.push(cursorTs);
      }

      const whereClause = whereParts.length ? `WHERE ${whereParts.join(' AND ')}` : '';
      const queryLimit = limit + 1;

      const [rows] = await pool.query(
        `SELECT
            bp.id,
            bp.user_id,
            bp.category,
            bp.description,
            bp.media_type,
            bp.media_url,
            bp.media_alt,
            COALESCE(bp.women_only, 0) AS women_only,
            bp.created_at,
            u.name AS author_name,
            COALESCE(u.gender, '') AS author_gender,
            ${avatarSelect},
            ${latestCommentAvatarSelect},
            COALESCE(ur.reaction_type, CASE WHEN ul.user_id IS NULL THEN NULL ELSE 'love' END) AS reaction_by_viewer,
            CASE WHEN ur.user_id IS NULL AND ul.user_id IS NULL THEN 0 ELSE 1 END AS liked_by_viewer
         FROM blog_posts bp
         INNER JOIN users u ON u.id = bp.user_id
         LEFT JOIN blog_post_reactions ur
           ON ur.post_id = bp.id
          AND ur.user_id = ?
         LEFT JOIN blog_post_likes ul
           ON ul.post_id = bp.id
          AND ul.user_id = ?
         ${whereClause}
         ORDER BY bp.created_at DESC, bp.id DESC
         LIMIT ?`,
        [...params, queryLimit],
      );

      const page = buildFeedPaginationResult(rows, limit);
      const postIds = page.rows.map((row) => Number(row.id || 0)).filter((id) => id > 0);
      if (!postIds.length) {
        return res.json({
          posts: [],
          nextCursor: null,
          hasMore: false,
        });
      }

      const postPlaceholders = postIds.map(() => '?').join(', ');
      const [reactionRows, legacyLikeRows, viewRows, commentRows] = await Promise.all([
        pool.query(
          `SELECT
             post_id,
             SUM(reaction_type = 'love') AS love_count,
             SUM(reaction_type = 'fire') AS fire_count,
             SUM(reaction_type = 'power') AS power_count,
             SUM(reaction_type = 'wow') AS wow_count,
             COUNT(*) AS reaction_count
           FROM blog_post_reactions
           WHERE post_id IN (${postPlaceholders})
           GROUP BY post_id`,
          postIds,
        ),
        pool.query(
          `SELECT post_id, COUNT(*) AS legacy_like_count
           FROM blog_post_likes
           WHERE post_id IN (${postPlaceholders})
           GROUP BY post_id`,
          postIds,
        ),
        pool.query(
          `SELECT post_id, COUNT(*) AS view_count
           FROM blog_post_views
           WHERE post_id IN (${postPlaceholders})
           GROUP BY post_id`,
          postIds,
        ),
        pool.query(
          `SELECT c.post_id, COUNT(*) AS comment_count
           FROM blog_post_comments c
           INNER JOIN users cu ON cu.id = c.user_id
           WHERE c.post_id IN (${postPlaceholders})
             AND ${buildVisibleUserClause('cu')}
           GROUP BY c.post_id`,
          postIds,
        ),
      ]);

      const reactionMap = new Map(reactionRows[0].map((row) => [Number(row.post_id || 0), row]));
      const legacyLikeMap = new Map(legacyLikeRows[0].map((row) => [Number(row.post_id || 0), Number(row.legacy_like_count || 0)]));
      const viewMap = new Map(viewRows[0].map((row) => [Number(row.post_id || 0), Number(row.view_count || 0)]));
      const commentMap = new Map(commentRows[0].map((row) => [Number(row.post_id || 0), Number(row.comment_count || 0)]));

      const posts = page.rows.map((row) => {
        const postId = Number(row.id || 0);
        const reactionRow = reactionMap.get(postId);
        const legacyLikes = legacyLikeMap.get(postId) || 0;
        return mapBlogPostRow({
          ...row,
          love_count: Number(reactionRow?.love_count || 0) + legacyLikes,
          fire_count: Number(reactionRow?.fire_count || 0),
          power_count: Number(reactionRow?.power_count || 0),
          wow_count: Number(reactionRow?.wow_count || 0),
          reactions_total: Number(reactionRow?.reaction_count || 0) + legacyLikes,
          likes_count: Number(reactionRow?.reaction_count || 0) + legacyLikes,
          views_count: viewMap.get(postId) || 0,
          comments_count: commentMap.get(postId) || 0,
        });
      });

      return res.json({
        posts,
        nextCursor: page.nextCursor,
        hasMore: page.hasMore,
      });
    } catch (error) {
      console.error('GET /api/blogs failed:', error);
      return res.status(500).json({ error: error.message || 'Failed to fetch blogs feed' });
    }
  });

  router.get('/blogs/:postId', requireAuth('user', 'coach', 'gym_owner'), async (req, res) => {
    try {
      await ensureCommunityInfrastructureOnce();
      const postId = toPositiveInteger(req.params?.postId);
      if (!postId) {
        return res.status(400).json({ error: 'postId must be a positive integer' });
      }

      const viewerUserId = Number(req.authUser?.id || 0) || 0;
      const access = await loadVisiblePostForViewer(postId, viewerUserId, req.authUser);
      if (access.error) {
        return res.status(access.status).json({ error: access.error });
      }

      const post = await fetchBlogPostById(postId, viewerUserId);
      if (!post) {
        return res.status(404).json({ error: 'Post not found' });
      }

      return res.json({ post });
    } catch (error) {
      console.error('GET /api/blogs/:postId failed:', error);
      return res.status(500).json({ error: error.message || 'Failed to fetch blog post' });
    }
  });

  router.post(
    '/blogs',
    authMutationRateLimit,
    requireAuth('user', 'coach', 'gym_owner'),
    requireUserAccess((req) => req.body?.userId || req.authUser?.id, { allowSelf: true }),
    async (req, res) => {
      try {
        await ensureCommunityInfrastructureOnce();
        const userId = resolveRequestUserId(req);
        if (!userId) {
          return res.status(400).json({ error: 'userId must be a positive integer' });
        }

        const description = String(req.body?.description || '').trim();
        if (!description) {
          return res.status(400).json({ error: 'description is required' });
        }
        if (description.length > 5000) {
          return res.status(400).json({ error: 'description is too long (max 5000 chars)' });
        }

        const categoryRaw = String(req.body?.category || 'Recovery').trim();
        const category = BLOG_CATEGORIES.has(categoryRaw) ? categoryRaw : 'Recovery';

        const mediaType = String(req.body?.mediaType || '').trim().toLowerCase();
        if (!BLOG_MEDIA_TYPES.has(mediaType)) {
          return res.status(400).json({ error: 'mediaType must be image or video' });
        }

        const mediaUrl = normalizeBlogMediaUrl(req.body?.mediaUrl);
        if (!mediaUrl) {
          return res.status(400).json({ error: 'mediaUrl is required' });
        }
        if (mediaUrl.length > 8000000) {
          return res.status(400).json({ error: 'mediaUrl payload is too large' });
        }

        const mediaAltRaw = String(req.body?.mediaAlt || '').trim();
        const mediaAlt = mediaAltRaw.slice(0, 255) || 'User uploaded media';
        const womenOnly = Boolean(req.body?.womenOnly);

        const userCheck = await loadActivePostingUser(userId);
        if (userCheck.error) {
          return res.status(userCheck.status).json({
            error: userCheck.error,
            ...(userCheck.bannedUntil ? { bannedUntil: userCheck.bannedUntil } : {}),
          });
        }
        if (womenOnly && !isFemaleGender(userCheck.user?.gender)) {
          return res.status(403).json({ error: 'Only women can publish women-only posts' });
        }

        const [result] = await pool.execute(
          `INSERT INTO blog_posts (
             user_id,
             category,
             description,
             media_type,
             media_url,
             media_alt,
             women_only
           ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [userId, category, description, mediaType, mediaUrl, mediaAlt, womenOnly ? 1 : 0],
        );

        const postId = Number(result.insertId);
        const post = await fetchBlogPostById(postId, userId);
        let pointsSummary = null;
        try {
          pointsSummary = await recomputeUserPointsAndRank(userId);
        } catch (pointsError) {
          console.warn('Blog post points sync failed after create:', pointsError?.message || pointsError);
        }

        return res.status(201).json({
          post,
          pointsAwarded: blogPostUploadPoints,
          totalPoints: pointsSummary ? Number(pointsSummary.totalPoints || 0) : null,
          blogPoints: pointsSummary ? Number(pointsSummary.blogPoints || 0) : null,
          blogPostCount: pointsSummary ? Number(pointsSummary.blogPostCount || 0) : null,
        });
      } catch (error) {
        console.error('POST /api/blogs failed:', error);
        return res.status(500).json({ error: error.message || 'Failed to create blog post' });
      }
    },
  );

  const handleUpdateBlogPost = async (req, res) => {
    let conn;
    try {
      await ensureCommunityInfrastructureOnce();
      const postId = toPositiveInteger(req.params?.postId);
      const userId = resolveRequestUserId(req);

      if (!postId) {
        return res.status(400).json({ error: 'postId must be a positive integer' });
      }
      if (!userId) {
        return res.status(400).json({ error: 'userId must be a positive integer' });
      }

      const hasDescription = Object.prototype.hasOwnProperty.call(req.body || {}, 'description');
      const hasCategory = Object.prototype.hasOwnProperty.call(req.body || {}, 'category');
      const hasMediaAlt = Object.prototype.hasOwnProperty.call(req.body || {}, 'mediaAlt');

      if (!hasDescription && !hasCategory && !hasMediaAlt) {
        return res.status(400).json({ error: 'At least one editable field is required' });
      }

      let description = null;
      if (hasDescription) {
        description = String(req.body?.description || '').trim();
        if (!description) {
          return res.status(400).json({ error: 'description is required' });
        }
        if (description.length > 5000) {
          return res.status(400).json({ error: 'description is too long (max 5000 chars)' });
        }
      }

      let category = null;
      if (hasCategory) {
        const categoryRaw = String(req.body?.category || '').trim();
        if (!BLOG_CATEGORIES.has(categoryRaw)) {
          return res.status(400).json({ error: 'Invalid category value' });
        }
        category = categoryRaw;
      }

      let mediaAlt = null;
      if (hasMediaAlt) {
        const mediaAltRaw = String(req.body?.mediaAlt || '').trim();
        mediaAlt = mediaAltRaw.slice(0, 255) || 'User uploaded media';
      }

      conn = await pool.getConnection();
      await conn.beginTransaction();

      const [postRows] = await conn.execute(
        `SELECT id, user_id
         FROM blog_posts
         WHERE id = ?
         LIMIT 1
         FOR UPDATE`,
        [postId],
      );

      if (!postRows.length) {
        await conn.rollback();
        return res.status(404).json({ error: 'Post not found' });
      }

      const ownerId = Number(postRows[0]?.user_id || 0);
      if (ownerId !== userId) {
        await conn.rollback();
        return res.status(403).json({ error: 'You can only edit your own post' });
      }

      const updateParts = [];
      const updateParams = [];

      if (description !== null) {
        updateParts.push('description = ?');
        updateParams.push(description);
      }
      if (category !== null) {
        updateParts.push('category = ?');
        updateParams.push(category);
      }
      if (mediaAlt !== null) {
        updateParts.push('media_alt = ?');
        updateParams.push(mediaAlt);
      }

      await conn.execute(
        `UPDATE blog_posts
         SET ${updateParts.join(', ')}
         WHERE id = ?`,
        [...updateParams, postId],
      );

      await conn.commit();

      const post = await fetchBlogPostById(postId, userId);
      return res.json({ post });
    } catch (error) {
      if (conn) await conn.rollback();
      console.error('Update blog post failed:', error);
      return res.status(500).json({ error: error.message || 'Failed to update post' });
    } finally {
      if (conn) conn.release();
    }
  };

  const handleDeleteBlogPost = async (req, res) => {
    let conn;
    try {
      await ensureCommunityInfrastructureOnce();
      const postId = toPositiveInteger(req.params?.postId);
      const userId = resolveRequestUserId(req);

      if (!postId) {
        return res.status(400).json({ error: 'postId must be a positive integer' });
      }
      if (!userId) {
        return res.status(400).json({ error: 'userId must be a positive integer' });
      }

      conn = await pool.getConnection();
      await conn.beginTransaction();

      const [postRows] = await conn.execute(
        `SELECT id, user_id
         FROM blog_posts
         WHERE id = ?
         LIMIT 1
         FOR UPDATE`,
        [postId],
      );

      if (!postRows.length) {
        await conn.rollback();
        return res.status(404).json({ error: 'Post not found' });
      }

      const ownerId = Number(postRows[0]?.user_id || 0);
      if (ownerId !== userId) {
        await conn.rollback();
        return res.status(403).json({ error: 'You can only delete your own post' });
      }

      await conn.execute('DELETE FROM blog_post_comments WHERE post_id = ?', [postId]);
      await conn.execute('DELETE FROM blog_post_reactions WHERE post_id = ?', [postId]);
      await conn.execute('DELETE FROM blog_post_likes WHERE post_id = ?', [postId]);
      await conn.execute('DELETE FROM blog_post_views WHERE post_id = ?', [postId]);
      await conn.execute('DELETE FROM blog_posts WHERE id = ?', [postId]);

      await conn.commit();

      let pointsSummary = null;
      try {
        pointsSummary = await recomputeUserPointsAndRank(userId);
      } catch (pointsError) {
        console.warn('Blog post points sync failed after delete:', pointsError?.message || pointsError);
      }

      return res.json({
        success: true,
        postId,
        totalPoints: pointsSummary ? Number(pointsSummary.totalPoints || 0) : null,
        blogPoints: pointsSummary ? Number(pointsSummary.blogPoints || 0) : null,
        blogPostCount: pointsSummary ? Number(pointsSummary.blogPostCount || 0) : null,
      });
    } catch (error) {
      if (conn) await conn.rollback();
      console.error('Delete blog post failed:', error);
      return res.status(500).json({ error: error.message || 'Failed to delete post' });
    } finally {
      if (conn) conn.release();
    }
  };

  router.put(
    '/blogs/:postId',
    authMutationRateLimit,
    requireAuth('user', 'coach', 'gym_owner'),
    requireUserAccess((req) => req.body?.userId || req.query?.userId || req.authUser?.id, { allowSelf: true }),
    handleUpdateBlogPost,
  );
  router.post(
    '/blogs/:postId/update',
    authMutationRateLimit,
    requireAuth('user', 'coach', 'gym_owner'),
    requireUserAccess((req) => req.body?.userId || req.query?.userId || req.authUser?.id, { allowSelf: true }),
    handleUpdateBlogPost,
  );

  router.delete(
    '/blogs/:postId',
    authMutationRateLimit,
    requireAuth('user', 'coach', 'gym_owner'),
    requireUserAccess((req) => req.body?.userId || req.query?.userId || req.authUser?.id, { allowSelf: true }),
    handleDeleteBlogPost,
  );
  router.post(
    '/blogs/:postId/delete',
    authMutationRateLimit,
    requireAuth('user', 'coach', 'gym_owner'),
    requireUserAccess((req) => req.body?.userId || req.query?.userId || req.authUser?.id, { allowSelf: true }),
    handleDeleteBlogPost,
  );

  router.post(
    '/blogs/:postId/like/toggle',
    authMutationRateLimit,
    requireAuth('user', 'coach', 'gym_owner'),
    requireUserAccess((req) => req.body?.userId || req.authUser?.id, { allowSelf: true }),
    async (req, res) => {
      try {
        await ensureCommunityInfrastructureOnce();
        const postId = toPositiveInteger(req.params?.postId);
        const userId = resolveRequestUserId(req);
        const mode = String(req.body?.mode || 'toggle').trim().toLowerCase();
        const likeOnly = mode === 'like';

        if (!postId) return res.status(400).json({ error: 'postId must be a positive integer' });
        if (!userId) return res.status(400).json({ error: 'userId must be a positive integer' });

        const access = await loadVisiblePostForViewer(postId, userId, req.authUser);
        if (access.error) return res.status(access.status).json({ error: access.error });

        const current = await getBlogReactionSummary(postId, userId);
        const desiredReaction = likeOnly ? 'love' : (current.reactionByViewer ? null : 'love');

        const summary = await applyViewerPostReaction({
          req,
          postId,
          postOwnerId: Number(access.post?.user_id || 0),
          userId,
          desiredReaction,
          eventKind: 'like',
        });

        return res.json({
          postId,
          liked: Boolean(summary.reactionByViewer),
          likesCount: summary.total,
          reactionsTotal: summary.total,
          reactionType: summary.reactionByViewer,
          reactions: {
            love: summary.loveCount,
            fire: summary.fireCount,
            power: summary.powerCount,
            wow: summary.wowCount,
          },
        });
      } catch (error) {
        console.error('POST /api/blogs/:postId/like/toggle failed:', error);
        return res.status(500).json({ error: error.message || 'Failed to update post like' });
      }
    },
  );

  router.post(
    '/blogs/:postId/reaction',
    authMutationRateLimit,
    requireAuth('user', 'coach', 'gym_owner'),
    requireUserAccess((req) => req.body?.userId || req.authUser?.id, { allowSelf: true }),
    async (req, res) => {
      try {
        await ensureCommunityInfrastructureOnce();
        const postId = toPositiveInteger(req.params?.postId);
        const userId = resolveRequestUserId(req);
        const hasReactionType = Object.prototype.hasOwnProperty.call(req.body || {}, 'reactionType');
        const rawReactionType = req.body?.reactionType;
        const requestedReaction = normalizeBlogReactionType(rawReactionType);

        if (!postId) return res.status(400).json({ error: 'postId must be a positive integer' });
        if (!userId) return res.status(400).json({ error: 'userId must be a positive integer' });
        if (hasReactionType && rawReactionType != null && String(rawReactionType).trim() && !requestedReaction) {
          return res.status(400).json({ error: 'reactionType is invalid' });
        }

        const access = await loadVisiblePostForViewer(postId, userId, req.authUser);
        if (access.error) return res.status(access.status).json({ error: access.error });

        const current = await getBlogReactionSummary(postId, userId);
        const desiredReaction = (!requestedReaction || requestedReaction === current.reactionByViewer)
          ? null
          : requestedReaction;

        const summary = await applyViewerPostReaction({
          req,
          postId,
          postOwnerId: Number(access.post?.user_id || 0),
          userId,
          desiredReaction,
          eventKind: 'reaction',
        });

        return res.json({
          postId,
          reactionType: summary.reactionByViewer,
          reactionsTotal: summary.total,
          likesCount: summary.total,
          reactions: {
            love: summary.loveCount,
            fire: summary.fireCount,
            power: summary.powerCount,
            wow: summary.wowCount,
          },
        });
      } catch (error) {
        console.error('POST /api/blogs/:postId/reaction failed:', error);
        return res.status(500).json({ error: error.message || 'Failed to update post reaction' });
      }
    },
  );

  router.post(
    '/blogs/:postId/view',
    authMutationRateLimit,
    requireAuth('user', 'coach', 'gym_owner'),
    requireUserAccess((req) => req.body?.userId || req.authUser?.id, { allowSelf: true }),
    async (req, res) => {
      try {
        await ensureCommunityInfrastructureOnce();
        const postId = toPositiveInteger(req.params?.postId);
        const userId = resolveRequestUserId(req);

        if (!postId) return res.status(400).json({ error: 'postId must be a positive integer' });
        if (!userId) return res.status(400).json({ error: 'userId must be a positive integer' });

        const access = await loadVisiblePostForViewer(postId, userId, req.authUser);
        if (access.error) return res.status(access.status).json({ error: access.error });

        const [insertResult] = await pool.execute(
          `INSERT IGNORE INTO blog_post_views (post_id, user_id, view_date)
           VALUES (?, ?, CURDATE())`,
          [postId, userId],
        );

        const [viewCountRows] = await pool.execute(
          `SELECT COUNT(*) AS views_count
           FROM blog_post_views
           WHERE post_id = ?`,
          [postId],
        );

        return res.json({
          postId,
          viewsCount: Number(viewCountRows[0]?.views_count || 0),
          tracked: Number(insertResult.affectedRows || 0) > 0,
        });
      } catch (error) {
        console.error('POST /api/blogs/:postId/view failed:', error);
        return res.status(500).json({ error: error.message || 'Failed to track post view' });
      }
    },
  );

  router.get('/blogs/:postId/comments', requireAuth('user', 'coach', 'gym_owner'), async (req, res) => {
    try {
      await ensureCommunityInfrastructureOnce();
      const postId = toPositiveInteger(req.params?.postId);
      if (!postId) {
        return res.status(400).json({ error: 'postId must be a positive integer' });
      }

      const viewerUserId = Number(req.authUser?.id || 0) || 0;
      const access = await loadVisiblePostForViewer(postId, viewerUserId, req.authUser);
      if (access.error) return res.status(access.status).json({ error: access.error });

      const limit = clampBlogLimit(req.query.limit, 120, 250);
      const profileImageColumn = await getProfileImageColumn();
      const avatarSelect = profileImageColumn ? `COALESCE(u.${profileImageColumn}, '') AS avatar_url` : `'' AS avatar_url`;

      const [rows] = await pool.query(
        `SELECT
           c.id,
           c.post_id,
           c.user_id,
           c.comment_text,
           c.created_at,
           u.name AS author_name,
           ${avatarSelect}
          FROM blog_post_comments c
          INNER JOIN users u ON u.id = c.user_id
          WHERE c.post_id = ?
            AND ${buildVisibleUserClause('u')}
          ORDER BY c.created_at ASC, c.id ASC
          LIMIT ?`,
        [postId, limit],
      );

      const comments = rows.map(mapBlogCommentRow);
      return res.json({
        postId,
        comments,
        commentsCount: comments.length,
      });
    } catch (error) {
      console.error('GET /api/blogs/:postId/comments failed:', error);
      return res.status(500).json({ error: error.message || 'Failed to fetch comments' });
    }
  });

  router.post(
    '/blogs/:postId/comments',
    authMutationRateLimit,
    requireAuth('user', 'coach', 'gym_owner'),
    requireUserAccess((req) => req.body?.userId || req.authUser?.id, { allowSelf: true }),
    async (req, res) => {
      try {
        await ensureCommunityInfrastructureOnce();
        const postId = toPositiveInteger(req.params?.postId);
        const userId = resolveRequestUserId(req);
        const text = String(req.body?.text || '').trim();

        if (!postId) return res.status(400).json({ error: 'postId must be a positive integer' });
        if (!userId) return res.status(400).json({ error: 'userId must be a positive integer' });
        if (!text) return res.status(400).json({ error: 'Comment text is required' });
        if (text.length > 1000) {
          return res.status(400).json({ error: 'Comment is too long (max 1000 chars)' });
        }

        const userCheck = await loadActivePostingUser(userId);
        if (userCheck.error) {
          return res.status(userCheck.status).json({
            error: userCheck.error,
            ...(userCheck.bannedUntil ? { bannedUntil: userCheck.bannedUntil } : {}),
          });
        }

        const access = await loadVisiblePostForViewer(postId, userId, req.authUser);
        if (access.error) return res.status(access.status).json({ error: access.error });

        const [insertResult] = await pool.execute(
          `INSERT INTO blog_post_comments (post_id, user_id, comment_text)
           VALUES (?, ?, ?)`,
          [postId, userId, text],
        );

        const insertedCommentId = Number(insertResult.insertId);
        const profileImageColumn = await getProfileImageColumn();
        const avatarSelect = profileImageColumn ? `COALESCE(u.${profileImageColumn}, '') AS avatar_url` : `'' AS avatar_url`;

        const [commentRows] = await pool.execute(
          `SELECT
             c.id,
             c.post_id,
             c.user_id,
             c.comment_text,
             c.created_at,
             u.name AS author_name,
             ${avatarSelect}
           FROM blog_post_comments c
           INNER JOIN users u ON u.id = c.user_id
           WHERE c.id = ?
           LIMIT 1`,
          [insertedCommentId],
        );

        const [countRows] = await pool.execute(
          `SELECT COUNT(*) AS comments_count
           FROM blog_post_comments c
           INNER JOIN users u ON u.id = c.user_id
           WHERE c.post_id = ?
              AND ${buildVisibleUserClause('u')}`,
          [postId],
        );

        const postOwnerId = Number(access.post?.user_id || 0);
        if (postOwnerId && postOwnerId !== userId) {
          try {
            const actorName = String(commentRows[0]?.author_name || '').trim() || 'Someone';
            await req.app.locals.notificationService.sendNotification({
              userId: postOwnerId,
              type: NOTIFICATION_TYPES.SOCIAL_ACTIVITY,
              variables: { senderName: actorName, action: 'commented on' },
              route: `/posts/${postId}?comment=${insertedCommentId}`,
              entityType: 'blog_comment',
              entityId: insertedCommentId,
              data: { postId, commentId: insertedCommentId, actorUserId: userId, event: 'comment' },
              notificationKey: `SOCIAL_ACTIVITY:comment:${insertedCommentId}`,
            });
          } catch (notifyError) {
            console.warn('Blog comment notification insert skipped:', notifyError?.message || notifyError);
          }
        }

        return res.status(201).json({
          postId,
          comment: commentRows.length ? mapBlogCommentRow(commentRows[0]) : null,
          commentsCount: Number(countRows[0]?.comments_count || 0),
        });
      } catch (error) {
        console.error('POST /api/blogs/:postId/comments failed:', error);
        return res.status(500).json({ error: error.message || 'Failed to add comment' });
      }
    },
  );

  const handleDeleteBlogComment = async (req, res) => {
    let conn;
    try {
      await ensureCommunityInfrastructureOnce();
      const postId = toPositiveInteger(req.params?.postId);
      const commentId = toPositiveInteger(req.params?.commentId);
      const userId = resolveRequestUserId(req);

      if (!postId) return res.status(400).json({ error: 'postId must be a positive integer' });
      if (!commentId) return res.status(400).json({ error: 'commentId must be a positive integer' });
      if (!userId) return res.status(400).json({ error: 'userId must be a positive integer' });

      conn = await pool.getConnection();
      await conn.beginTransaction();

      const [rows] = await conn.execute(
        `SELECT c.id, c.user_id AS comment_user_id, bp.user_id AS post_owner_id
         FROM blog_post_comments c
         INNER JOIN blog_posts bp ON bp.id = c.post_id
         WHERE c.id = ? AND c.post_id = ?
         LIMIT 1
         FOR UPDATE`,
        [commentId, postId],
      );

      if (!rows.length) {
        await conn.rollback();
        return res.status(404).json({ error: 'Comment not found' });
      }

      const commentAuthorId = Number(rows[0].comment_user_id || 0);
      const postOwnerId = Number(rows[0].post_owner_id || 0);
      if (commentAuthorId !== userId && postOwnerId !== userId) {
        await conn.rollback();
        return res.status(403).json({ error: 'You can only delete your own comments' });
      }

      await conn.execute('DELETE FROM blog_post_comments WHERE id = ? AND post_id = ?', [commentId, postId]);
      await conn.commit();

      const [countRows] = await pool.execute(
        `SELECT COUNT(*) AS comments_count
         FROM blog_post_comments c
         INNER JOIN users u ON u.id = c.user_id
         WHERE c.post_id = ?
           AND ${buildVisibleUserClause('u')}`,
        [postId],
      );

      return res.json({
        success: true,
        postId,
        commentId,
        commentsCount: Number(countRows[0]?.comments_count || 0),
      });
    } catch (error) {
      if (conn) await conn.rollback();
      console.error('Delete blog comment failed:', error);
      return res.status(500).json({ error: error.message || 'Failed to delete comment' });
    } finally {
      if (conn) conn.release();
    }
  };

  router.delete(
    '/blogs/:postId/comments/:commentId',
    authMutationRateLimit,
    requireAuth('user', 'coach', 'gym_owner'),
    requireUserAccess((req) => req.body?.userId || req.query?.userId || req.authUser?.id, { allowSelf: true }),
    handleDeleteBlogComment,
  );
  router.post(
    '/blogs/:postId/comments/:commentId/delete',
    authMutationRateLimit,
    requireAuth('user', 'coach', 'gym_owner'),
    requireUserAccess((req) => req.body?.userId || req.query?.userId || req.authUser?.id, { allowSelf: true }),
    handleDeleteBlogComment,
  );

  return router;
};
