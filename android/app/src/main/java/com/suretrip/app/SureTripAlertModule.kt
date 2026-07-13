package com.suretrip.app

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.os.Build
import android.provider.Settings
import android.net.Uri
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class SureTripAlertModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName() = "SureTripAlertModule"

  @ReactMethod
  fun startBackgroundRefresh() {
    createNotificationChannel(reactContext)
    requestNotificationPermission()
    scheduleNextRefresh(reactContext)
  }

  @ReactMethod
  fun showNotification(title: String, body: String) {
    showAlertNotification(reactContext, title, body)
  }

  @ReactMethod
  fun scheduleAlarmNotification(title: String, body: String, runAtMs: Double, requestCode: Double) {
    createAlarmChannel(reactContext)
    requestNotificationPermission()
    scheduleAlarmNotification(
      reactContext,
      title,
      body,
      runAtMs.toLong(),
      requestCode.toInt(),
    )
  }

  @ReactMethod
  fun cancelAlarmNotification(requestCode: Double) {
    cancelAlarmNotification(reactContext, requestCode.toInt())
  }

  @ReactMethod
  fun stopBackgroundRefresh() {
    cancelRefresh(reactContext)
  }

  private fun requestNotificationPermission() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      return
    }

    val activity = getCurrentActivity() ?: return
    if (
      ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) !=
        PackageManager.PERMISSION_GRANTED
    ) {
      ActivityCompat.requestPermissions(
        activity,
        arrayOf(Manifest.permission.POST_NOTIFICATIONS),
        notificationPermissionRequestCode,
      )
    }
  }

  companion object {
    const val channelId = "suretrip_live_alerts_v2"
    const val alarmChannelId = "suretrip_journey_alarms_v1"
    const val alertRequestCode = 7131
    const val alarmAction = "com.suretrip.app.JOURNEY_ALARM"
    private const val refreshIntervalMs = 10L * 60L * 1000L
    private const val notificationPermissionRequestCode = 7132

    fun scheduleNextRefresh(context: Context) {
      val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val pendingIntent = refreshPendingIntent(context)
      val runAt = System.currentTimeMillis() + refreshIntervalMs

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        alarmManager.setAndAllowWhileIdle(
          AlarmManager.RTC_WAKEUP,
          runAt,
          pendingIntent,
        )
      } else {
        alarmManager.set(
          AlarmManager.RTC_WAKEUP,
          runAt,
          pendingIntent,
        )
      }
    }

    fun cancelRefresh(context: Context) {
      val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      alarmManager.cancel(refreshPendingIntent(context))
    }

    fun scheduleAlarmNotification(
      context: Context,
      title: String,
      body: String,
      runAtMs: Long,
      requestCode: Int,
    ) {
      if (runAtMs <= System.currentTimeMillis()) {
        return
      }

      val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val intent = Intent(context, SureTripAlertReceiver::class.java).apply {
        action = alarmAction
        putExtra("title", title)
        putExtra("body", body)
      }
      val pendingIntent = PendingIntent.getBroadcast(
        context,
        requestCode,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      val showIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      val showPendingIntent = PendingIntent.getActivity(
        context,
        requestCode + 100000,
        showIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )

      alarmManager.setAlarmClock(
        AlarmManager.AlarmClockInfo(runAtMs, showPendingIntent),
        pendingIntent,
      )
    }

    fun cancelAlarmNotification(context: Context, requestCode: Int) {
      val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val intent = Intent(context, SureTripAlertReceiver::class.java).apply {
        action = alarmAction
      }
      val pendingIntent = PendingIntent.getBroadcast(
        context,
        requestCode,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )

      alarmManager.cancel(pendingIntent)
      pendingIntent.cancel()
    }

    private fun refreshPendingIntent(context: Context): PendingIntent {
      val intent = Intent(context, SureTripAlertReceiver::class.java)

      return PendingIntent.getBroadcast(
        context,
        alertRequestCode,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    }

    fun createNotificationChannel(context: Context) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
        return
      }

      val channel = NotificationChannel(
        channelId,
        "SureTrip Live Alerts",
        NotificationManager.IMPORTANCE_HIGH,
      )
      channel.description = "Train and PNR status updates"
      channel.enableVibration(true)
      channel.vibrationPattern = longArrayOf(0, 250, 120, 250)
      channel.setSound(
        Settings.System.DEFAULT_NOTIFICATION_URI,
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_NOTIFICATION)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build(),
      )

      val notificationManager =
        context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      notificationManager.createNotificationChannel(channel)
    }

    fun createAlarmChannel(context: Context) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
        return
      }

      val alarmSound: Uri = Settings.System.DEFAULT_ALARM_ALERT_URI
        ?: Settings.System.DEFAULT_NOTIFICATION_URI
      val channel = NotificationChannel(
        alarmChannelId,
        "SureTrip Journey Alarms",
        NotificationManager.IMPORTANCE_HIGH,
      )
      channel.description = "Boarding and destination alarms"
      channel.enableVibration(true)
      channel.vibrationPattern = longArrayOf(0, 600, 250, 600, 250, 600)
      channel.setSound(
        alarmSound,
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build(),
      )

      val notificationManager =
        context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      notificationManager.createNotificationChannel(channel)
    }

    fun showAlertNotification(context: Context, title: String, body: String) {
      createNotificationChannel(context)

      if (
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
        ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) !=
          PackageManager.PERMISSION_GRANTED
      ) {
        return
      }

      val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      val pendingIntent = PendingIntent.getActivity(
        context,
        0,
        launchIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      val notification = NotificationCompat.Builder(context, channelId)
        .setSmallIcon(context.applicationInfo.icon)
        .setContentTitle(title)
        .setContentText(body)
        .setStyle(NotificationCompat.BigTextStyle().bigText(body))
        .setContentIntent(pendingIntent)
        .setPriority(NotificationCompat.PRIORITY_HIGH)
        .setCategory(NotificationCompat.CATEGORY_STATUS)
        .setDefaults(NotificationCompat.DEFAULT_SOUND or NotificationCompat.DEFAULT_VIBRATE)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setAutoCancel(true)
        .build()

      NotificationManagerCompat.from(context).notify(
        System.currentTimeMillis().toInt(),
        notification,
      )
    }

    fun showAlarmNotification(context: Context, title: String, body: String) {
      createAlarmChannel(context)

      if (
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
        ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) !=
          PackageManager.PERMISSION_GRANTED
      ) {
        return
      }

      val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      val pendingIntent = PendingIntent.getActivity(
        context,
        0,
        launchIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      val notification = NotificationCompat.Builder(context, alarmChannelId)
        .setSmallIcon(context.applicationInfo.icon)
        .setContentTitle(title)
        .setContentText(body)
        .setStyle(NotificationCompat.BigTextStyle().bigText(body))
        .setContentIntent(pendingIntent)
        .setPriority(NotificationCompat.PRIORITY_MAX)
        .setCategory(NotificationCompat.CATEGORY_ALARM)
        .setDefaults(NotificationCompat.DEFAULT_SOUND or NotificationCompat.DEFAULT_VIBRATE)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setAutoCancel(true)
        .build()

      NotificationManagerCompat.from(context).notify(
        System.currentTimeMillis().toInt(),
        notification,
      )
    }
  }
}
