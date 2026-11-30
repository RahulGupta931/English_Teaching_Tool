import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Mascot } from "@/components/Brand";
import { Body, ErrorText, Header, Muted, Screen } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { C, F, themed } from "@/lib/theme";

type Legal = { title: string; updated: string; intro: string; sections: { heading: string; paragraphs: string[] }[] };

/** About, Privacy, Refund or Terms (/legal?page=privacy). The text comes from the API, shared with the website. */
export default function LegalScreen() {
  const { page: slug = "about" } = useLocalSearchParams<{ page?: string }>();
  const [page, setPage] = useState<Legal | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Legal>(`/v1/legal/${encodeURIComponent(slug)}`).then(setPage).catch((e) => setError(errorText(e)));
  }, [slug]);

  return (
    <Screen scroll style={{ paddingBottom: 40, gap: 16 }}>
      <Header title={page?.title ?? ""} />
      <ErrorText>{error}</ErrorText>
      {!page ? (!error && <ActivityIndicator color={C.green} />) : (
        <>
          {slug === "about" && <Mascot pose="wave" width={120} style={{ alignSelf: "center" }} />}
          <Muted style={{ fontSize: 13 }}>Last updated {page.updated}</Muted>
          <Body>{page.intro}</Body>
          {page.sections.map((sec) => (
            <View key={sec.heading} style={{ gap: 8 }}>
              <Text style={s.heading}>{sec.heading}</Text>
              {sec.paragraphs.map((p, i) => <Text key={i} style={s.para}>{p}</Text>)}
            </View>
          ))}
        </>
      )}
    </Screen>
  );
}

const s = themed(() => StyleSheet.create({
  heading: { fontFamily: F.bold, fontSize: 18, color: C.ink, marginTop: 6 },
  para: { fontFamily: F.regular, fontSize: 15, lineHeight: 22, color: C.muted },
}));
