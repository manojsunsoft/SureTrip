import React from 'react';
import {
  Image,
  ImageSourcePropType,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {getStationLabel, searchStations} from '../services/railwayReferenceService';
import {colors} from '../theme/colors';

type Props = {
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  icon?: ImageSourcePropType;
};

export function StationAutocompleteInput({placeholder, value, onChangeText, icon}: Props) {
  const [focused, setFocused] = React.useState(false);
  const [displayValue, setDisplayValue] = React.useState(() => getStationLabel(value));
  const blurTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const suggestions = React.useMemo(() => searchStations(displayValue, 20), [displayValue]);
  const showSuggestions = focused && suggestions.length > 0;

  const clearBlurTimer = () => {
    if (blurTimer.current) {
      clearTimeout(blurTimer.current);
      blurTimer.current = undefined;
    }
  };

  const handleChangeText = (text: string) => {
    clearBlurTimer();
    setFocused(true);
    setDisplayValue(text);
    onChangeText(text);
  };

  React.useEffect(() => {
    if (!focused) {
      setDisplayValue(getStationLabel(value));
    }
  }, [focused, value]);

  React.useEffect(() => clearBlurTimer, []);

  return (
    <View style={styles.wrapper}>
      <View style={[styles.iconInput, showSuggestions && styles.activeInput]}>
        {icon ? <Image source={icon} style={styles.inputIcon} /> : null}
        <TextInput
          placeholder={placeholder}
          value={displayValue}
          onChangeText={handleChangeText}
          onFocus={() => {
            clearBlurTimer();
            setFocused(true);
          }}
          onBlur={() => {
            blurTimer.current = setTimeout(() => setFocused(false), 250);
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          style={styles.input}
          placeholderTextColor={colors.muted}
        />
      </View>
      {showSuggestions ? (
        <ScrollView
          style={styles.suggestions}
          contentContainerStyle={styles.suggestionsContent}
          keyboardShouldPersistTaps="always"
          nestedScrollEnabled
          onScrollBeginDrag={clearBlurTimer}
          onTouchStart={clearBlurTimer}
          showsVerticalScrollIndicator={suggestions.length > 4}>
          {suggestions.map(station => (
            <Pressable
              key={`${station.code}-${station.name}`}
              accessibilityRole="button"
              onPress={() => {
                clearBlurTimer();
                onChangeText(station.code);
                setDisplayValue(`${station.code} - ${station.name}`);
                setFocused(false);
              }}
              style={styles.suggestionRow}>
              <Text style={styles.stationName} numberOfLines={1}>{station.name}</Text>
              <Text style={styles.stationCode}>{station.code}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {gap: 6},
  iconInput: {
    minHeight: 54,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  activeInput: {borderColor: colors.blue},
  inputIcon: {width: 22, height: 22, resizeMode: 'contain', tintColor: colors.blue},
  input: {flex: 1, color: colors.ink, fontWeight: '800', fontSize: 14, paddingVertical: 0},
  suggestions: {
    marginRight: 46,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    maxHeight: 220,
    overflow: 'hidden',
  },
  suggestionsContent: {flexGrow: 0},
  suggestionRow: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  stationName: {flex: 1, color: colors.ink, fontSize: 13, fontWeight: '800'},
  stationCode: {
    color: colors.blue,
    backgroundColor: colors.sky,
    borderRadius: 6,
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 12,
    fontWeight: '900',
  },
});
