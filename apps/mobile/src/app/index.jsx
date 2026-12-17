// apps/mobile/src/app/index.jsx
import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "../lib/auth";
import { colors } from "../lib/theme";

export default function Index() {
  const { ready, me } = useAuth();
  if (!ready)
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.blush }}>
        <ActivityIndicator color={colors.rose} />
      </View>
    );
  return <Redirect href={!me ? "/welcome" : me.emailVerified === false ? "/confirm-email" : "/discover"} />;
}
