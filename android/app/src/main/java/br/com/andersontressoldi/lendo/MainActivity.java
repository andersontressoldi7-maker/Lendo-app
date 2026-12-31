package br.com.andersontressoldi.lendo;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AgeSignalPlugin.class);
        registerPlugin(PushPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
