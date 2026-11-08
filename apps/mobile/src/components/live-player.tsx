import { useVideoPlayer, VideoView } from 'expo-video';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

const EMBED_HOSTS = /youtube\.com|youtu\.be|vimeo\.com|facebook\.com|instagram\.com/i;

/** YouTube watch/short/live links play only through their embed URL. */
function toEmbedUrl(url: string): string {
  const yt =
    /youtu\.be\/([\w-]{6,})/.exec(url)?.[1] ??
    /[?&]v=([\w-]{6,})/.exec(url)?.[1] ??
    /youtube\.com\/(?:live|shorts|embed)\/([\w-]{6,})/.exec(url)?.[1];
  if (yt) return `https://www.youtube.com/embed/${yt}?autoplay=1&playsinline=1`;
  const vimeo = /vimeo\.com\/(?:video\/)?(\d+)/.exec(url)?.[1];
  if (vimeo) return `https://player.vimeo.com/video/${vimeo}?autoplay=1`;
  return url;
}

/** HLS (.m3u8) and direct video files play natively; social links play embedded. */
export function LivePlayer({ url }: { url: string }) {
  if (EMBED_HOSTS.test(url)) {
    return (
      <View style={styles.frame}>
        <WebView
          source={{ uri: toEmbedUrl(url) }}
          allowsFullscreenVideo
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          javaScriptEnabled
          domStorageEnabled
          style={{ backgroundColor: '#000' }}
        />
      </View>
    );
  }
  return <NativePlayer url={url} />;
}

function NativePlayer({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => {
    p.play();
  });
  return (
    <View style={styles.frame}>
      <VideoView player={player} style={StyleSheet.absoluteFill} nativeControls contentFit="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', borderRadius: 16, overflow: 'hidden' },
});
