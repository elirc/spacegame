import { Redirect } from "expo-router";
import { useSession } from "../src/stores/session";

export default function Splash() {
  const { accessToken } = useSession();
  return accessToken ? <Redirect href="/(game)" /> : <Redirect href="/(auth)/login" />;
}
