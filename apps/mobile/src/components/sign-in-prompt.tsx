import { router } from 'expo-router';
import { View } from 'react-native';
import { EmptyState, type IconName } from './ui';
import { useI18n } from '@/lib/i18n';
import { colors } from '@/theme';

export function SignInPrompt({ message, next, icon = 'lock-closed-outline' }: { message: string; next: string; icon?: IconName }) {
  const { t } = useI18n();
  return (
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.background }}>
      <EmptyState
        icon={icon}
        title={t('account.signIn.promptTitle')}
        text={message}
        action={t('common.actions.signIn')}
        onAction={() => router.push(`/login?next=${encodeURIComponent(next)}`)}
      />
    </View>
  );
}
