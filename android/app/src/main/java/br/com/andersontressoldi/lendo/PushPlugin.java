package br.com.andersontressoldi.lendo;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;

// Pede a permissão, entrega o token do aparelho e avisa qual tela abrir ao tocar na notificação.
@CapacitorPlugin(name = "Push", permissions = @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications"))
public class PushPlugin extends Plugin {
    static boolean foreground;
    static String screen = "";
    private String launchRoute;

    @Override
    public void load() {
        launchRoute = getActivity().getIntent().getStringExtra("route");
        getActivity().getIntent().removeExtra("route");
    }

    @PluginMethod
    public void register(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "permitted");
        } else {
            token(call);
        }
    }

    @PermissionCallback
    private void permitted(PluginCall call) {
        if (getPermissionState("notifications") == PermissionState.GRANTED) token(call);
        else call.resolve(new JSObject());
    }

    private void token(PluginCall call) {
        if (FirebaseApp.getApps(getContext()).isEmpty()) { call.resolve(new JSObject()); return; }
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(t -> {
            JSObject out = new JSObject();
            if (t.isSuccessful()) out.put("token", t.getResult());
            call.resolve(out);
        });
    }

    @PluginMethod
    public void launch(PluginCall call) {
        JSObject out = new JSObject();
        if (launchRoute != null) out.put("route", launchRoute);
        launchRoute = null;
        call.resolve(out);
    }

    @PluginMethod
    public void screen(PluginCall call) {
        screen = call.getString("route", "");
        call.resolve();
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        String route = intent.getStringExtra("route");
        if (route == null) return;
        JSObject data = new JSObject();
        data.put("route", route);
        notifyListeners("open", data, true);
    }

    @Override
    protected void handleOnResume() {
        foreground = true;
        PushService.clear(getContext());
    }

    @Override
    protected void handleOnPause() {
        foreground = false;
    }
}
