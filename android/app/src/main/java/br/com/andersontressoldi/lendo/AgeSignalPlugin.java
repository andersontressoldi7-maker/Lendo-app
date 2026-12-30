package br.com.andersontressoldi.lendo;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.agesignals.AgeSignalsAccessRequest;
import com.google.android.play.agesignals.AgeSignalsManager;
import com.google.android.play.agesignals.AgeSignalsManagerFactory;
import com.google.android.play.agesignals.AgeSignalsRequest;
import com.google.android.play.agesignals.model.AgeSignalsStatus;

// Faixa de idade informada pela Play Store (beta). Sem resposta, devolve vazio e vale a data do cadastro.
@CapacitorPlugin(name = "AgeSignal")
public class AgeSignalPlugin extends Plugin {
    @PluginMethod
    public void check(PluginCall call) {
        try {
            AgeSignalsManager manager = AgeSignalsManagerFactory.create(getContext().getApplicationContext());
            manager.requestAgeSignalsAccess(AgeSignalsAccessRequest.builder().setActivity(getActivity()).build())
                .addOnSuccessListener(access -> {
                    Integer status = access.ageSignalsStatus();
                    if (status == null || status != AgeSignalsStatus.SHARED) { call.resolve(new JSObject()); return; }
                    manager.checkAgeSignals(AgeSignalsRequest.builder().build())
                        .addOnSuccessListener(r -> {
                            JSObject out = new JSObject();
                            if (r.ageUpper() != null) out.put("upper", r.ageUpper().intValue());
                            call.resolve(out);
                        })
                        .addOnFailureListener(e -> call.resolve(new JSObject()));
                })
                .addOnFailureListener(e -> call.resolve(new JSObject()));
        } catch (Exception e) {
            call.resolve(new JSObject());
        }
    }
}
