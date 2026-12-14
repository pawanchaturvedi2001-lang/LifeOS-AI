import * as Location from "expo-location";
import { remindersApi } from "../api/client";
import { sendLocalNotification } from "./notificationService";

export async function evaluateLocationReminders() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") {
    throw new Error("Location permission is required for geofence reminders.");
  }

  // Use Balanced accuracy to preserve smartphone battery life
  const pos = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });

  const result = await remindersApi.checkLocation(
    pos.coords.latitude,
    pos.coords.longitude
  );

  for (const match of result.triggered || []) {
    await sendLocalNotification(
      `LifeOS Location Reminder`,
      `${match.reminder.title} (${Math.round(match.distance_meters)}m away)`
    );
  }

  return {
    coords: pos.coords,
    result,
  };
}
