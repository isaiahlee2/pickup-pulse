import { Platform, StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from 'react-native';

import { C } from '@/lib/theme';

/** The web build loads this variable font from public/fonts (see public/index.html). */
export const FONT = Platform.OS === 'web' ? "'Bricolage Grotesque', system-ui, sans-serif" : undefined;

/** Use these instead of React Native's own Text/TextInput so every screen gets the app's font. */
export function Text({ style, ...rest }: TextProps) {
  return <RNText {...rest} style={[s.font, style]} />;
}
export function TextInput({ style, ...rest }: TextInputProps) {
  return <RNTextInput placeholderTextColor={C.placeholder} {...rest} style={[s.font, style]} />;
}

const s = StyleSheet.create({ font: { fontFamily: FONT } });
