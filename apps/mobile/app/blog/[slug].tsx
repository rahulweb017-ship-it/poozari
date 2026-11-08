import Ionicons from '@expo/vector-icons/Ionicons';
import { ApiClientError, readingMinutes, type BlogPost } from '@poozari/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { BlogPostRow } from '@/components/browse-blog';
import { BrowseImage } from '@/components/browse-ui';
import { Markdown } from '@/components/markdown';
import { Badge, Button, Divider, EmptyState, ErrorBox, IconButton, SectionHeader, Skeleton, T } from '@/components/ui';
import { absoluteUrl, api, errorMessage, SITE_URL } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formatDate } from '@/lib/labels';
import { colors, fonts, radius, space } from '@/theme';

export default function BlogPostScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t } = useI18n();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [related, setRelated] = useState<BlogPost[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const p = await api.getBlogPost(slug);
      setPost(p);
      const all = await api.listBlogPosts().catch(() => [] as BlogPost[]);
      const others = all.filter((o) => o.slug !== p.slug);
      setRelated(
        [...others.filter((o) => o.category === p.category), ...others.filter((o) => o.category !== p.category)].slice(0, 3),
      );
    } catch (e) {
      setError(e);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  const share = () => {
    if (!post) return;
    const url = `${SITE_URL}/blog/${post.slug}`;
    Share.share({ message: t('browse.blog.shareMessage', { title: post.title, url }), url }).catch(() => undefined);
  };

  const headerOptions = (
    <Stack.Screen
      options={{
        headerRight: post
          ? () => <IconButton icon="share-social-outline" onPress={share} background="transparent" size={38} />
          : undefined,
      }}
    />
  );

  if (error && !post) {
    const notFound = error instanceof ApiClientError && error.status === 404;
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, padding: space.lg }}>
        {headerOptions}
        {notFound ? (
          <EmptyState
            icon="document-text-outline"
            title={t('browse.blog.notFoundTitle')}
            text={t('browse.blog.notFoundBody')}
            action={t('browse.blog.backToBlog')}
            onAction={() => router.navigate('/blog')}
          />
        ) : (
          <View style={{ gap: space.lg }}>
            <ErrorBox message={errorMessage(error, t('browse.blog.postError'))} />
            <Button title={t('common.actions.retry')} variant="secondary" icon="refresh" onPress={load} />
          </View>
        )}
      </View>
    );
  }

  if (!post) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {headerOptions}
        <Skeleton height={220} radius={0} />
        <View style={{ padding: space.lg, gap: 12 }}>
          <Skeleton width="25%" height={14} />
          <Skeleton width="90%" height={28} />
          <Skeleton width="55%" height={12} />
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} width={i % 3 === 2 ? '70%' : '100%'} height={12} />
          ))}
        </View>
      </View>
    );
  }

  const meta = [
    post.authorName ? t('browse.blog.by', { author: post.authorName }) : '',
    formatDate(post.publishedAt ?? post.createdAt),
    t('browse.blog.readingTime', { minutes: readingMinutes(post.body ?? '') }),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {headerOptions}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 48 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            colors={[colors.accent]}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        <BrowseImage uri={absoluteUrl(post.coverImageUrl)} icon="book" style={styles.cover} iconSize={52} />

        <View style={styles.sheet}>
          {post.category ? <Badge label={post.category} tone="accent" /> : null}
          <T variant="display">{post.title}</T>
          <View style={styles.meta}>
            <Ionicons name="time-outline" size={14} color={colors.muted} />
            <T variant="caption" style={{ flex: 1 }}>
              {meta}
            </T>
          </View>
          {post.excerpt ? (
            <T variant="body" style={styles.excerpt}>
              {post.excerpt}
            </T>
          ) : null}
          <Divider style={{ marginVertical: space.sm }} />
          <Markdown source={post.body ?? ''} />

          {post.tags?.length ? (
            <View style={styles.tags}>
              {post.tags.map((tag) => (
                <View key={tag} style={styles.tag}>
                  <Text style={styles.tagText}>#{tag.replace(/^#/, '')}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <Button
            title={t('browse.blog.shareArticle')}
            variant="outline"
            size="md"
            icon="share-social-outline"
            onPress={share}
            style={{ marginTop: space.lg }}
          />
        </View>

        {related.length ? (
          <View style={{ paddingHorizontal: space.lg, paddingTop: space.xl, gap: space.md }}>
            <SectionHeader
              title={t('browse.blog.related')}
              action={t('browse.blog.backToBlog')}
              onAction={() => router.navigate('/blog')}
            />
            {related.map((r) => (
              <BlogPostRow key={r.id} post={r} />
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { width: '100%', height: 220 },
  sheet: {
    marginTop: -24,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: space.lg,
    paddingTop: space.xl,
    gap: space.sm,
  },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  excerpt: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 23, color: colors.foreground },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: space.xl },
  tag: { backgroundColor: colors.accentSoft, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  tagText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.accentDark },
});
