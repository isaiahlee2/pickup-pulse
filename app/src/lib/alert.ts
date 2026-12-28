import { Alert, Platform, type AlertButton } from 'react-native';

export type Dialog = { id: number; title: string; message?: string; buttons: AlertButton[] };
let host: ((d: Dialog) => void) | null = null;
let nextId = 1;
/** <DialogHost> in the root layout registers itself here */
export const setDialogHost = (fn: ((d: Dialog) => void) | null) => { host = fn; };

/** Same call as Alert.alert. On the web it shows the app's own dialog (Alert.alert does nothing in a browser). */
export function alert(title: string, message?: string, buttons?: AlertButton[]) {
  if (Platform.OS !== 'web') return Alert.alert(title, message, buttons);
  if (host) return host({ id: nextId++, title, message, buttons: buttons ?? [] });
  window.alert(message ? `${title}\n\n${message}` : title);
}
