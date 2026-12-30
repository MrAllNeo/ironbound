package com.samimi.kularenasi;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;

/** Oyunu uygulamanın içindeki dosyadan açar. İnternet izni yoktur, dışarı bağlanamaz. */
public class Oyun extends Activity {
  private WebView web;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    if (android.os.Build.VERSION.SDK_INT >= 28) {
      // Çentikli ekranda siyah bant kalmasın (LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES = 1).
      try {
        WindowManager.LayoutParams p = getWindow().getAttributes();
        WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1);
        getWindow().setAttributes(p);
      } catch (Exception ignored) {
      }
    }
    web = new WebView(this);
    web.setBackgroundColor(0xff0a0b14);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setHapticFeedbackEnabled(false);
    web.setLongClickable(false);
    web.setOnLongClickListener(new View.OnLongClickListener() {
      @Override
      public boolean onLongClick(View v) {
        return true;
      }
    });
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setTextZoom(100);
    s.setSupportZoom(false);
    s.setAllowContentAccess(false);
    s.setAllowFileAccess(true);
    s.setUserAgentString(s.getUserAgentString() + " KulArenasiApp");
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
    web.loadUrl("file:///android_asset/index.html");
    hide();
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
    web.evaluateJavascript("window.__geri ? __geri() : 'cik'", new ValueCallback<String>() {
      @Override
      public void onReceiveValue(String v) {
        if (v == null || v.contains("cik")) finish();
      }
    });
  }

  @Override
  protected void onPause() {
    web.evaluateJavascript("window.__sus && __sus()", null);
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
