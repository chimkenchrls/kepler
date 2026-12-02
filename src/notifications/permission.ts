import * as Notifications from 'expo-notifications';

/** True once Kepler may post notifications. Asks only if Android still lets it. Create the channel first: Android 13+ only prompts once one exists. */
export async function allowNotifications(): Promise<boolean> {
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
  return permission.granted;
}
