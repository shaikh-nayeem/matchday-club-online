package com.nayeem.matchday;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;
import java.net.URI;
import java.util.Locale;

/** A small Java Android shell for the hosted club website. No server secrets belong here. */
public class MainActivity extends Activity {
    private static final int FILE_REQUEST = 42;
    private static final int GREEN = 0xff185c48;
    private WebView web;
    private LinearLayout root;
    private ProgressBar progress;
    private TextView status;
    private String server = "";
    private ValueCallback<Uri[]> chooser;
    private FrameLayout videoContainer;
    private WebChromeClient.CustomViewCallback videoCallback;
    private boolean failed;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        WebView.setWebContentsDebuggingEnabled(false);
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xfff5f7f3);
        // Insets keep controls away from the status/navigation bars on Android 15+.
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        setContentView(root);
        String saved = getPreferences(MODE_PRIVATE).getString("server", "");
        String configured = getString(R.string.default_server_url).trim();
        server = normalize(saved.isEmpty() ? configured : saved);
        if (server.isEmpty()) showSetup(); else showWebsite();
    }

    static String normalize(String input) {
        try {
            URI u = new URI(input.trim());
            String host = u.getHost();
            if (!"https".equalsIgnoreCase(u.getScheme()) || host == null || !host.contains(".")
                    || u.getUserInfo() != null || u.getQuery() != null || u.getFragment() != null
                    || (u.getPort() != -1 && u.getPort() != 443)
                    || !(u.getPath().isEmpty() || "/".equals(u.getPath()))) return "";
            return "https://" + host.toLowerCase(Locale.ROOT);
        } catch (Exception e) { return ""; }
    }

    private boolean sameOrigin(String address) {
        try {
            URI uri = new URI(address), base = new URI(server);
            return "https".equalsIgnoreCase(uri.getScheme()) && base.getHost().equalsIgnoreCase(uri.getHost())
                    && (uri.getPort() == -1 || uri.getPort() == 443) && uri.getUserInfo() == null;
        } catch (Exception e) { return false; }
    }

    private TextView label(String text, int size, int color) {
        TextView v = new TextView(this); v.setText(text); v.setTextSize(size); v.setTextColor(color); return v;
    }
    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }

    private void showSetup() {
        destroyWeb(); root.removeAllViews();
        LinearLayout panel = new LinearLayout(this); panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER_VERTICAL); panel.setPadding(dp(28), dp(24), dp(28), dp(24));
        root.addView(panel, new LinearLayout.LayoutParams(-1, -1));
        panel.addView(label("MATCHDAY CLUB", 15, GREEN));
        TextView title = label("Your club.\nOne connection.", 32, 0xff173c35);
        title.setPadding(0, dp(20), 0, dp(18)); panel.addView(title);
        panel.addView(label("Paste the HTTPS website address shared by Nayeem. This is saved on this phone. Then sign in with your own member account.", 15, 0xff63796b));
        EditText address = new EditText(this); address.setSingleLine(true);
        address.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);
        address.setHint("https://your-club.onrender.com"); address.setText(server);
        LinearLayout.LayoutParams inputParams = new LinearLayout.LayoutParams(-1, dp(60)); inputParams.topMargin = dp(22);
        panel.addView(address, inputParams);
        Button connect = new Button(this); connect.setText(R.string.connect_club); connect.setTextColor(Color.WHITE); connect.setBackgroundTintList(android.content.res.ColorStateList.valueOf(GREEN));
        panel.addView(connect, new LinearLayout.LayoutParams(-1, dp(54)));
        connect.setOnClickListener(v -> {
            String url = normalize(address.getText().toString());
            if (url.isEmpty()) { address.setError("Enter only the HTTPS website address, without /login or other paths."); return; }
            server = url; getPreferences(MODE_PRIVATE).edit().putString("server", server).apply(); showWebsite();
        });
        TextView hint=label("Your laptop does not need to be running. Internet is required. Only use your club’s trusted website address.",12,0xff63796b);
        hint.setPadding(0,dp(18),0,0);panel.addView(hint);
    }

    private void showWebsite() {
        root.removeAllViews();
        LinearLayout bar = new LinearLayout(this); bar.setGravity(Gravity.CENTER_VERTICAL);bar.setPadding(dp(10),0,dp(6),0);bar.setBackgroundColor(GREEN);
        TextView name=label(getString(R.string.app_name),16,Color.WHITE);bar.addView(name,new LinearLayout.LayoutParams(0,dp(48),1));name.setGravity(Gravity.CENTER_VERTICAL);
        Button reload = new Button(this);reload.setText(R.string.reload);bar.addView(reload,new LinearLayout.LayoutParams(dp(86),dp(48)));
        Button settings=new Button(this);settings.setText(R.string.change_link);bar.addView(settings,new LinearLayout.LayoutParams(dp(68),dp(48)));
        root.addView(bar,new LinearLayout.LayoutParams(-1,dp(52)));
        progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);root.addView(progress,new LinearLayout.LayoutParams(-1,dp(3)));
        status=label("",12,0xff173c35);status.setPadding(dp(12),dp(8),dp(12),dp(8));status.setVisibility(View.GONE);root.addView(status);
        web=new WebView(this);root.addView(web,new LinearLayout.LayoutParams(-1,0,1));
        WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setJavaScriptCanOpenWindowsAutomatically(false);s.setSupportMultipleWindows(false);
        s.setMediaPlaybackRequiresUserGesture(true);s.setSafeBrowsingEnabled(true);
        CookieManager.getInstance().setAcceptCookie(true);CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){
                if (!req.isForMainFrame()) return false;
                String address=req.getUrl().toString();if(sameOrigin(address))return false;
                if(req.hasGesture() && "https".equalsIgnoreCase(req.getUrl().getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW,req.getUrl())); } catch(ActivityNotFoundException ignored){}
                }
                return true;
            }
            @Override public void onPageStarted(WebView v,String url,Bitmap icon){failed=false;progress.setVisibility(View.VISIBLE);status.setVisibility(View.GONE);}
            @Override public void onPageFinished(WebView v,String url){progress.setVisibility(View.GONE);CookieManager.getInstance().flush();}
            @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError error){if(req.isForMainFrame())showConnectionError();}
            @Override public void onReceivedHttpError(WebView v,WebResourceRequest req,WebResourceResponse response){if(req.isForMainFrame()&&response.getStatusCode()>=500)showConnectionError();}
            @Override public void onReceivedSslError(WebView v,SslErrorHandler handler,SslError error){handler.cancel();status.setText(R.string.secure_error);status.setVisibility(View.VISIBLE);}
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onProgressChanged(WebView v,int value){progress.setProgress(value);}
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(chooser!=null)chooser.onReceiveValue(null);chooser=callback;
                if(!sameOrigin(v.getUrl())){chooser.onReceiveValue(null);chooser=null;return true;}
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");intent.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/jpeg","image/png","image/webp","video/mp4"});
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try{startActivityForResult(intent,FILE_REQUEST);}catch(ActivityNotFoundException e){chooser.onReceiveValue(null);chooser=null;Toast.makeText(MainActivity.this,"No file picker is available",Toast.LENGTH_LONG).show();}return true;
            }
            @Override public void onShowCustomView(View view,CustomViewCallback callback){
                if(videoContainer!=null){callback.onCustomViewHidden();return;}
                videoContainer=new FrameLayout(MainActivity.this);videoContainer.setBackgroundColor(Color.BLACK);videoContainer.addView(view,new FrameLayout.LayoutParams(-1,-1));
                videoCallback=callback;addContentView(videoContainer,new ViewGroup.LayoutParams(-1,-1));
            }
            @Override public void onHideCustomView(){hideVideo();}
        });
        reload.setOnClickListener(v->{web.stopLoading();web.loadUrl(server);});
        settings.setOnClickListener(v->new AlertDialog.Builder(this).setTitle("Change club address?")
                .setMessage("This clears this app's saved login. Your account and club data are kept.")
                .setNegativeButton("Cancel",null).setPositiveButton("Change",(d,w)->{
                    CookieManager.getInstance().removeAllCookies(done->{CookieManager.getInstance().flush();getPreferences(MODE_PRIVATE).edit().remove("server").apply();showSetup();});
                }).show());
        web.loadUrl(server);
    }
    private void showConnectionError(){failed=true;status.setText(R.string.connection_error);status.setVisibility(View.VISIBLE);progress.setVisibility(View.GONE);}
    private void hideVideo(){if(videoContainer!=null){((ViewGroup)videoContainer.getParent()).removeView(videoContainer);videoContainer=null;if(videoCallback!=null)videoCallback.onCustomViewHidden();videoCallback=null;}}
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==FILE_REQUEST&&chooser!=null){Uri[] value=null;if(result==RESULT_OK&&data!=null&&data.getData()!=null&&"content".equals(data.getData().getScheme()))value=new Uri[]{data.getData()};chooser.onReceiveValue(value);chooser=null;}}
    @Override public void onBackPressed(){if(videoContainer!=null)hideVideo();else if(web!=null&&web.canGoBack())web.goBack();else super.onBackPressed();}
    @Override protected void onPause(){super.onPause();CookieManager.getInstance().flush();if(web!=null)web.onPause();}
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
    private void destroyWeb(){if(chooser!=null){chooser.onReceiveValue(null);chooser=null;}hideVideo();if(web!=null){web.stopLoading();web.destroy();web=null;}}
    @Override protected void onDestroy(){destroyWeb();super.onDestroy();}
}
