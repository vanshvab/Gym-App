package app.overhuman;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(BarPaint.class);
        registerPlugin(RideHold.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
