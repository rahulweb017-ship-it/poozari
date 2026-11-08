import { Linking, Modal, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { IconButton } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { colors } from '@/theme';

export interface CheckoutOrder {
  orderId: string;
  amountInr: number;
  keyId: string;
}

export interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export type CheckoutResult =
  | { type: 'success'; response: RazorpayResponse }
  | { type: 'dismiss' }
  | { type: 'error'; message: string };

export interface CheckoutRequest {
  order: CheckoutOrder;
  description: string;
  prefill?: { name?: string; contact?: string; email?: string };
}

/**
 * Razorpay Standard Checkout hosted in a WebView, so the app needs no native
 * payment SDK. The page posts exactly one result back and the modal closes.
 */
export function RazorpayCheckout({
  request,
  onResult,
}: {
  request: CheckoutRequest | null;
  onResult: (result: CheckoutResult) => void;
}) {
  const { t } = useI18n();
  if (!request) return null;

  const messages = { loadFailed: t('booking.checkout.loadFailed'), failed: t('booking.checkout.failed') };

  const options = {
    key: request.order.keyId,
    // Razorpay bills in paise.
    amount: request.order.amountInr * 100,
    currency: 'INR',
    name: 'poozari.com',
    description: request.description,
    order_id: request.order.orderId,
    prefill: request.prefill ?? {},
    theme: { color: colors.accent },
  };

  const html = `<!doctype html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>body{margin:0;background:${colors.background};font-family:sans-serif}</style>
</head><body>
<script>
  var msg = ${JSON.stringify(messages)};
  function send(m){ window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  var done = false;
  function finish(m){ if(done) return; done = true; send(m); }
  var s = document.createElement('script');
  s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onerror = function(){ finish({type:'error', message:msg.loadFailed}); };
  s.onload = function(){
    try {
      var o = ${JSON.stringify(options)};
      o.handler = function(r){ finish({type:'success', response:r}); };
      o.modal = { ondismiss: function(){ finish({type:'dismiss'}); } };
      var rzp = new Razorpay(o);
      rzp.on('payment.failed', function(e){
        var err = (e && e.error) || {};
        finish({type:'error', message: err.description || err.reason || msg.failed});
      });
      rzp.open();
    } catch (e) { finish({type:'error', message:String(e)}); }
  };
  document.body.appendChild(s);
</script></body></html>`;

  function onMessage(event: WebViewMessageEvent) {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as CheckoutResult;
      onResult(msg);
    } catch {
      onResult({ type: 'error', message: t('booking.checkout.unexpected') });
    }
  }

  return (
    <Modal visible animationType="slide" onRequestClose={() => onResult({ type: 'dismiss' })}>
      <SafeAreaView style={styles.fill}>
        {/* iOS has no back button, so this is the way out of a stalled bank page.
            If a payment did go through, the webhook still settles it. */}
        <View style={styles.header}>
          <IconButton
            icon="close"
            size={36}
            background={colors.line}
            accessibilityLabel={t('common.actions.close')}
            onPress={() => onResult({ type: 'dismiss' })}
          />
        </View>
        <View style={styles.fill}>
          <WebView
            originWhitelist={['*']}
            source={{ html, baseUrl: 'https://poozari.com' }}
            onMessage={onMessage}
            javaScriptEnabled
            domStorageEnabled
            setSupportMultipleWindows={false}
            // iOS blocks script-opened windows by default, and bank pages use them.
            // With no onOpenWindow handler they load in this same WebView.
            javaScriptCanOpenWindowsAutomatically={Platform.OS === 'ios'}
            // UPI apps and bank pages open outside the WebView.
            onShouldStartLoadWithRequest={(req) => {
              const url = req.url;
              if (/^(https?|about|data|blob):/i.test(url)) return true;
              const fallback = url.startsWith('intent:')
                ? decodeURIComponent(/S\.browser_fallback_url=([^;]+)/.exec(url)?.[1] ?? '')
                : '';
              // intent://pay?...#Intent;scheme=upi;package=...;end -> upi://pay?...
              const scheme = /;scheme=([^;]+)/.exec(url)?.[1] ?? 'upi';
              const target = url.startsWith('intent:')
                ? url.replace(/^intent:\/\//, `${scheme}://`).replace(/#Intent;.*$/, '')
                : url;
              Linking.openURL(target).catch(() => {
                if (fallback) Linking.openURL(fallback).catch(() => undefined);
              });
              return false;
            }}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12, paddingVertical: 8 },
});
