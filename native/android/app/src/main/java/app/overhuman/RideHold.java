package app.overhuman;

import android.content.Context;
import android.content.Intent;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** While a ride runs on a trainer or a sensor, Android may not put the app to sleep with the screen off (native/phone-ble.js, hold). */
@CapacitorPlugin(name = "RideHold")
public class RideHold extends Plugin {

    @PluginMethod
    public void start(PluginCall call) {
        Context c = getContext();
        Intent i = new Intent(c, RideHoldService.class)
            .putExtra("title", call.getString("title", ""))
            .putExtra("text", call.getString("text", ""));
        try {
            c.startForegroundService(i);
            call.resolve();
        } catch (RuntimeException e) {
            // Begun with the app already in the background: Android refuses, and the ride goes on while the app is open.
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), RideHoldService.class));
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        getContext().stopService(new Intent(getContext(), RideHoldService.class));
    }
}
