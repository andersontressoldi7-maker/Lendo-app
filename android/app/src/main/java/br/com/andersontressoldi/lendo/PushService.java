package br.com.andersontressoldi.lendo;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

// Até 3 notificações separadas; a partir da 4ª vira uma só, "Você tem N novas mensagens".
public class PushService extends FirebaseMessagingService {
    private static final String CHANNEL = "conversas";
    private static final int SUMMARY = 1000;

    static synchronized void clear(Context c) {
        c.getSharedPreferences("push", MODE_PRIVATE).edit().clear().apply();
        NotificationManagerCompat.from(c).cancelAll();
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        Map<String, String> data = message.getData();
        String route = data.get("route");
        // Quem já está olhando essa tela não precisa do aviso.
        if (route == null || (PushPlugin.foreground && route.equals(PushPlugin.screen))) return;
        synchronized (PushService.class) {
            try {
                show(data.get("title"), data.get("body"), data.get("kind"), route);
            } catch (Exception ignored) {
                // permissão negada ou dado inválido: não há o que mostrar
            }
        }
    }

    private void show(String title, String body, String kind, String route) throws Exception {
        NotificationManagerCompat manager = NotificationManagerCompat.from(this);
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Mensagens e respostas", NotificationManager.IMPORTANCE_HIGH));
        }
        SharedPreferences prefs = getSharedPreferences("push", MODE_PRIVATE);
        JSONArray unread = new JSONArray(prefs.getString("unread", "[]"));
        unread.put(new JSONObject().put("title", title).put("body", body).put("kind", kind).put("route", route));
        prefs.edit().putString("unread", unread.toString()).apply();

        int n = unread.length();
        if (n <= 3) {
            manager.notify(n, base(route, n).setContentTitle(title).setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body)).build());
            return;
        }
        boolean onlyMessages = true;
        NotificationCompat.InboxStyle inbox = new NotificationCompat.InboxStyle();
        for (int i = 0; i < n; i++) {
            JSONObject item = unread.getJSONObject(i);
            if (!"message".equals(item.getString("kind"))) onlyMessages = false;
            if (i >= n - 3) inbox.addLine(item.getString("title") + ": " + item.getString("body"));
        }
        String head = "Você tem " + n + (onlyMessages ? " novas mensagens" : " novas notificações");
        for (int i = 1; i <= 3; i++) manager.cancel(i);
        Notification summary = base(onlyMessages ? "/messages" : "/", SUMMARY)
            .setContentTitle(head).setContentText(title + ": " + body).setStyle(inbox).setNumber(n).build();
        manager.notify(SUMMARY, summary);
    }

    private NotificationCompat.Builder base(String route, int id) {
        Intent open = new Intent(this, MainActivity.class)
            .putExtra("route", route)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tap = PendingIntent.getActivity(this, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_lendo)
            .setColor(0xFF2F6F5E)
            .setContentIntent(tap)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE);
    }
}
