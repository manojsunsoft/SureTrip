package com.suretrip.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.facebook.react.HeadlessJsTaskService

class SureTripAlertReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    if (intent?.action == SureTripAlertModule.alarmAction) {
      SureTripAlertModule.showAlarmNotification(
        context,
        intent.getStringExtra("title") ?: "Journey Alarm",
        intent.getStringExtra("body") ?: "Your train alarm is due.",
      )
      return
    }

    SureTripAlertModule.scheduleNextRefresh(context)

    val serviceIntent = Intent(context, SureTripAlertTaskService::class.java)
    context.startService(serviceIntent)
    HeadlessJsTaskService.acquireWakeLockNow(context)
  }
}
