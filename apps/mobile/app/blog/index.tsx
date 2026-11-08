import type { BlogPost } from '@poozari/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';
import { BlogPostCard } from '@/components/browse-blog';
import { BrowseIntro, browseStyles } from '@/components/browse-ui';
import { Chip, EmptyState, ErrorBox, SkeletonList } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { colors, space } from '@/theme';

export default function BlogScreen() {
  const { t } = useI18n();
  const [posts, setPosts] = useState<BlogPost[] | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [category, setCategory] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [list, cats] = await Promise.all([
        api.listBlogPosts(),
        api.listBlogCategories().catch(() => null),
      ]);
      setPosts(list);
      setCategories(cats ?? [...new Set(list.map((p) => p.category).filter(Boolean))]);
    } catch (e) {
      setError(e);
      setPosts((v) => v ?? []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Posts are filtered in place so switching chips is instant.
  const visible = useMemo(
    () => (posts ?? []).filter((p) => !category || p.category === category),
    [posts, category],
  );

  const header = (
    <View style={browseStyles.header}>
      <BrowseIntro icon="book" pill={t('browse.blog.eyebrow')} title={t('browse.blog.title')} lead={t('browse.blog.lead')} />
      {categories.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -space.lg }}
          contentContainerStyle={{ gap: 8, paddingHorizontal: space.lg }}
        >
          <Chip label={t('browse.blog.allCategories')} active={!category} onPress={() => setCategory('')} />
          {categories.map((c) => (
            <Chip key={c} label={c} active={c === category} onPress={() => setCategory(c === category ? '' : c)} />
          ))}
        </ScrollView>
      ) : null}
      <ErrorBox message={error ? errorMessage(error, t('browse.blog.loadError')) : ''} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={posts ? visible : []}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: 40 }}
        ItemSeparatorComponent={() => <View style={{ height: space.lg }} />}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: space.lg }}>
            <BlogPostCard post={item} />
          </View>
        )}
        ListEmptyComponent={
          !posts ? (
            <SkeletonList count={2} />
          ) : error && !posts.length ? (
            <EmptyState
              icon="cloud-offline-outline"
              title={t('browse.blog.loadError')}
              action={t('common.actions.retry')}
              onAction={load}
            />
          ) : category ? (
            <EmptyState
              icon="book-outline"
              title={t('browse.blog.emptyTitle')}
              action={t('browse.blog.backToBlog')}
              onAction={() => setCategory('')}
            />
          ) : (
            <EmptyState icon="book-outline" title={t('browse.blog.emptyTitle')} text={t('browse.blog.empty')} />
          )
        }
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
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}
