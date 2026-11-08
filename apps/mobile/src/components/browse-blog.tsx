import Ionicons from '@expo/vector-icons/Ionicons';
import { readingMinutes, type BlogPost } from '@poozari/shared';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BrowseImage } from './browse-ui';
import { T } from './ui';
import { absoluteUrl } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formatDate } from '@/lib/labels';
import { colors, fonts, radius, shadow, space } from '@/theme';

/** "12 Mar 2025 · 4 min read" */
export function useBlogMeta() {
  const { t } = useI18n();
  return (post: BlogPost) =>
    [formatDate(post.publishedAt ?? post.createdAt), t('browse.blog.readingTime', { minutes: readingMinutes(post.body ?? '') })]
      .filter(Boolean)
      .join(' · ');
}

/** Full-width post card for the blog list. */
export function BlogPostCard({ post }: { post: BlogPost }) {
  const meta = useBlogMeta();
  return (
    <Pressable
      onPress={() => router.push(`/blog/${post.slug}`)}
      style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.985 }] }]}
    >
      <BrowseImage uri={absoluteUrl(post.coverImageUrl)} icon="book" style={styles.cover} iconSize={40} />
      <View style={styles.body}>
        {post.category ? <Text style={styles.category}>{post.category}</Text> : null}
        <T variant="h2" numberOfLines={2}>
          {post.title}
        </T>
        {post.excerpt ? (
          <T variant="body" numberOfLines={3} style={{ fontSize: 13 }}>
            {post.excerpt}
          </T>
        ) : null}
        <View style={styles.metaRow}>
          <Ionicons name="time-outline" size={13} color={colors.muted} />
          <T variant="caption">{meta(post)}</T>
        </View>
      </View>
    </Pressable>
  );
}

/** Compact row for related posts. */
export function BlogPostRow({ post }: { post: BlogPost }) {
  const meta = useBlogMeta();
  return (
    <Pressable
      onPress={() => router.push(`/blog/${post.slug}`)}
      android_ripple={{ color: colors.line }}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.9 }]}
    >
      <BrowseImage uri={absoluteUrl(post.coverImageUrl)} icon="book" style={styles.thumb} iconSize={24} width={76} />
      <View style={{ flex: 1, gap: 3 }}>
        {post.category ? <Text style={styles.category}>{post.category}</Text> : null}
        <T variant="h3" numberOfLines={2}>
          {post.title}
        </T>
        <T variant="caption" numberOfLines={1}>
          {meta(post)}
        </T>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', ...shadow.card },
  cover: { width: '100%', height: 170 },
  body: { padding: space.lg, gap: 6 },
  category: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase', color: colors.accent },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.md,
    ...shadow.card,
  },
  thumb: { width: 76, height: 76, borderRadius: radius.md, overflow: 'hidden' },
});
