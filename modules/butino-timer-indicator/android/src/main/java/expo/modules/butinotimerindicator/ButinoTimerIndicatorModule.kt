package expo.modules.butinotimerindicator

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ButinoTimerIndicatorModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ButinoTimerIndicator")
    AsyncFunction("sync") { deadlineMs: Double?, phaseLabel: String ->
      val context = appContext.reactContext ?: return@AsyncFunction
      val notifications = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      val deadline = deadlineMs?.takeIf { it.isFinite() }?.toLong()
      val remaining = (deadline ?: 0L) - System.currentTimeMillis()
      if (deadline == null || remaining <= 0L || remaining > 10_800_000L || !notifications.areNotificationsEnabled()) {
        notifications.cancel(COUNTDOWN_ID)
        return@AsyncFunction
      }
      if (Build.VERSION.SDK_INT >= 33 &&
          context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
        return@AsyncFunction
      }
      val builder = if (Build.VERSION.SDK_INT >= 26) {
        val channel = NotificationChannel(CHANNEL, "Butino · Pomodoro", NotificationManager.IMPORTANCE_LOW)
        channel.description = "Pomodoro countdown"
        channel.setShowBadge(false)
        notifications.createNotificationChannel(channel)
        Notification.Builder(context, CHANNEL)
      } else {
        @Suppress("DEPRECATION")
        Notification.Builder(context).setPriority(Notification.PRIORITY_LOW)
      }
      val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
      if (launch != null) {
        launch.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        builder.setContentIntent(PendingIntent.getActivity(
          context, COUNTDOWN_ID, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        ))
      }
      builder.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
        .setContentTitle("Butino")
        .setContentText(phaseLabel)
        .setCategory(Notification.CATEGORY_STOPWATCH)
        .setVisibility(Notification.VISIBILITY_PUBLIC)
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setWhen(deadline)
        .setShowWhen(true)
        .setUsesChronometer(true)
      if (Build.VERSION.SDK_INT >= 24) builder.setChronometerCountDown(true)
      if (Build.VERSION.SDK_INT >= 26) builder.setTimeoutAfter(remaining)
      if (Build.VERSION.SDK_INT >= 36) {
        // Public EXTRA_REQUEST_PROMOTED_ONGOING key. The OS can keep the normal notification.
        builder.addExtras(Bundle().apply { putBoolean("android.requestPromotedOngoing", true) })
      }
      try {
        notifications.notify(COUNTDOWN_ID, builder.build())
      } catch (_: SecurityException) {
        // The user can revoke permission while an asynchronous update is in flight.
      }
    }
  }

  companion object {
    private const val CHANNEL = "butino-pomodoro-countdown-v1"
    private const val COUNTDOWN_ID = 820419
  }
}
