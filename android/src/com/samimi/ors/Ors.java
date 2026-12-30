package com.samimi.ors;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Oyunu uygulamanın içindeki dosyalardan açar. İnternet izni yoktur, dışarı bağlanamaz.
 * Dosyalar https://ors.local adresinden sunulur: modüller, pano ve kayıt tarayıcıdaki gibi çalışır.
 */
public class Ors extends Activity {
  private static final String HOST = "ors.local";
  private static final int SAVE = 1, OPEN = 2;
  private WebView web;
  private String pending;
  private ValueCallback<Uri[]> picker;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    if (android.os.Build.VERSION.SDK_INT >= 28) {
      // Çentikli ekranda siyah bant kalmasın (SHORT_EDGES = 1).
      try {
        WindowManager.LayoutParams p = getWindow().getAttributes();
        WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1);
        getWindow().setAttributes(p);
      } catch (Exception ignored) {
      }
    }
    web = new WebView(this);
    web.setBackgroundColor(0xff2b211b);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setHapticFeedbackEnabled(false);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setTextZoom(100);
    s.setSupportZoom(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(true); // yedek dosyası seçici için
    web.addJavascriptInterface(new Bridge(), "OrsApp");
    web.setWebViewClient(new WebViewClient() {
      @Override
      public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        return HOST.equals(u.getHost()) ? asset(u.getPath()) : null;
      }

      // API 24'te geldi; derleme 23 ile yapıldığı için @Override yazılamaz, cihazda yine çağrılır.
      public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        return !HOST.equals(r.getUrl().getHost());
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override
      public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (picker != null) picker.onReceiveValue(null);
        picker = cb;
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
        try {
          startActivityForResult(i, OPEN);
        } catch (Exception e) {
          picker = null;
          return false;
        }
        return true;
      }
    });
    // Kenardaki düğmelere dokunuş telefonun "geri" hareketi sanılmasın (Android 10 ve üstü).
    if (android.os.Build.VERSION.SDK_INT >= 29) {
      web.addOnLayoutChangeListener(new View.OnLayoutChangeListener() {
        @Override
        public void onLayoutChange(View v, int l, int t, int r, int b, int a1, int a2, int a3, int a4) {
          try {
            java.util.List<android.graphics.Rect> all = java.util.Collections.singletonList(new android.graphics.Rect(0, 0, r - l, b - t));
            View.class.getMethod("setSystemGestureExclusionRects", java.util.List.class).invoke(v, all);
          } catch (Exception ignored) {
          }
        }
      });
    }
    setContentView(web);
    web.loadUrl("https://" + HOST + "/index.html");
    hide();
  }

  private WebResourceResponse asset(String path) {
    String p = path == null || path.equals("/") ? "index.html" : path.substring(1);
    String type = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".css") ? "text/css" : p.endsWith(".png") ? "image/png" : p.endsWith(".json") || p.endsWith(".webmanifest") ? "application/json" : "application/octet-stream";
    try {
      InputStream in = getAssets().open("www/" + p);
      return new WebResourceResponse(type, type.startsWith("image") ? null : "utf-8", in);
    } catch (IOException e) {
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
    }
  }

  /** Oyunun çağırabildiği iki iş: yedeği dosyaya yazmak ve çıkmak. */
  private class Bridge {
    @JavascriptInterface
    public void saveFile(final String name, final String text) {
      runOnUiThread(new Runnable() {
        @Override
        public void run() {
          pending = text;
          Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, name);
          try {
            startActivityForResult(i, SAVE);
          } catch (Exception ignored) {
          }
        }
      });
    }

    @JavascriptInterface
    public void quit() {
      runOnUiThread(new Runnable() {
        @Override
        public void run() {
          finish();
        }
      });
    }
  }

  @Override
  protected void onActivityResult(int code, int result, Intent data) {
    Uri u = result == RESULT_OK && data != null ? data.getData() : null;
    if (code == SAVE && u != null && pending != null) {
      try {
        OutputStream o = getContentResolver().openOutputStream(u);
        o.write(pending.getBytes("UTF-8"));
        o.close();
      } catch (Exception ignored) {
      }
      pending = null;
    } else if (code == OPEN && picker != null) {
      picker.onReceiveValue(u == null ? null : new Uri[] {u});
      picker = null;
    }
  }

  private void hide() {
    web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  @Override
  public void onWindowFocusChanged(boolean focus) {
    super.onWindowFocusChanged(focus);
    if (focus) hide();
  }

  @Override
  public void onBackPressed() {
    web.evaluateJavascript("window.__orsBack ? __orsBack() : false", new ValueCallback<String>() {
      @Override
      public void onReceiveValue(String v) {
        if (!"true".equals(v)) finish();
      }
    });
  }

  @Override
  protected void onPause() {
    web.onPause();
    super.onPause();
  }

  @Override
  protected void onResume() {
    super.onResume();
    web.onResume();
    hide();
  }

  @Override
  protected void onDestroy() {
    web.destroy();
    super.onDestroy();
  }
}
