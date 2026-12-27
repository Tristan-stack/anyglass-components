import { ProfileCard } from "@/components/anyglass/profile-card";

export default function ProfileCardTeam() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-6">
      <ProfileCard
        avatar="/media/avatar-cumulus.webp"
        name="Nora Cloud"
        handle="Photos, Lyon"
        light="rgb(90 190 255 / 0.8)"
        stats={[
          { value: "214", label: "photos" },
          { value: "37", label: "places" },
        ]}
      />
      <ProfileCard
        avatar="/media/avatar-pink-sky.webp"
        name="Elio Marsh"
        handle="Sound, Lisbon"
        light="rgb(255 170 90 / 0.85)"
        stats={[
          { value: "96", label: "tracks" },
          { value: "4", label: "albums" },
          { value: "11", label: "years" },
        ]}
        defaultFollowing
      />
    </div>
  );
}
