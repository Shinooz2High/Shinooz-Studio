export interface StudioGifItem {
  id: string;
  name: string;
  file: string;
  url: string;
  posterUrl: string;
  /** Normalized active content box [x, y, w, h] in 0..1 pre-calibrated for 98% layout */
  sourceCrop: [number, number, number, number];
  /** Pre-calibrated fit mode for 98% layout */
  defaultFitMode: 'stretch' | 'cover' | 'contain';
}

export const STUDIO_GIF_CATALOG: StudioGifItem[] = [
  {
    "id": "atk-rs6-apex-crimson",
    "name": "ATK RS6 ⚡ Apex Đỏ Đen (Crimson Slash)",
    "file": "ATK_RS6_Apex_Crimson_Slash.gif",
    "url": "studio-gifs/ATK_RS6_Apex_Crimson_Slash.gif",
    "posterUrl": "studio-gifs/ATK_RS6_Apex_Crimson_Slash.gif.png",
    "sourceCrop": [0.0, 0.0, 1.0, 1.0],
    "defaultFitMode": "stretch"
  },
  {
    "id": "atk-rs6-rapid-trigger-8k",
    "name": "ATK RS6 🎯 Rapid Trigger 8K Surge",
    "file": "ATK_RS6_Rapid_Trigger_8K.gif",
    "url": "studio-gifs/ATK_RS6_Rapid_Trigger_8K.gif",
    "posterUrl": "studio-gifs/ATK_RS6_Rapid_Trigger_8K.gif.png",
    "sourceCrop": [0.0, 0.0, 1.0, 1.0],
    "defaultFitMode": "stretch"
  },
  {
    "id": "atk-rs6-ice-blade",
    "name": "ATK RS6 ❄ Lưỡi Băng (Ice Blade Crystal)",
    "file": "ATK_RS6_Ice_Blade_Crystal.gif",
    "url": "studio-gifs/ATK_RS6_Ice_Blade_Crystal.gif",
    "posterUrl": "studio-gifs/ATK_RS6_Ice_Blade_Crystal.gif.png",
    "sourceCrop": [0.0, 0.0, 1.0, 1.0],
    "defaultFitMode": "stretch"
  },
  {
    "id": "atk-rs6-carbon-ember",
    "name": "ATK RS6 🔥 Carbon & Than Hồng",
    "file": "ATK_RS6_Carbon_Ember_Flow.gif",
    "url": "studio-gifs/ATK_RS6_Carbon_Ember_Flow.gif",
    "posterUrl": "studio-gifs/ATK_RS6_Carbon_Ember_Flow.gif.png",
    "sourceCrop": [0.0, 0.0, 1.0, 1.0],
    "defaultFitMode": "stretch"
  },
  {
    "id": "atk-rs6-cyber-ecg",
    "name": "ATK RS6 ♥ Nhịp Tim Cyber ECG",
    "file": "ATK_RS6_Cyber_ECG_Pulse.gif",
    "url": "studio-gifs/ATK_RS6_Cyber_ECG_Pulse.gif",
    "posterUrl": "studio-gifs/ATK_RS6_Cyber_ECG_Pulse.gif.png",
    "sourceCrop": [0.0, 0.0, 1.0, 1.0],
    "defaultFitMode": "stretch"
  },
  {
    "id": "atk-rs6-prism-vortex",
    "name": "ATK RS6 🌈 Lăng Kính Xoáy (Prism Vortex)",
    "file": "ATK_RS6_Prism_Vortex.gif",
    "url": "studio-gifs/ATK_RS6_Prism_Vortex.gif",
    "posterUrl": "studio-gifs/ATK_RS6_Prism_Vortex.gif.png",
    "sourceCrop": [0.0, 0.0, 1.0, 1.0],
    "defaultFitMode": "stretch"
  },
  {
    "id": "win60-ruby-heartbeat",
    "name": "WIN60 HE ♥ Nhịp Tim Ruby & Sóng Pha Lê",
    "file": "WIN60_HE_Ruby_Heartbeat_Crystal.gif",
    "url": "studio-gifs/WIN60_HE_Ruby_Heartbeat_Crystal.gif",
    "posterUrl": "studio-gifs/WIN60_HE_Ruby_Heartbeat_Crystal.gif.png",
    "sourceCrop": [0.0, 0.0, 1.0, 1.0],
    "defaultFitMode": "stretch"
  },
  {
    "id": "win60-ecg-to-heart",
    "name": "WIN60 HE ⚡ Sóng ECG → Tim Đỏ Ruby",
    "file": "WIN60_HE_ECG_To_Ruby_Heart.gif",
    "url": "studio-gifs/WIN60_HE_ECG_To_Ruby_Heart.gif",
    "posterUrl": "studio-gifs/WIN60_HE_ECG_To_Ruby_Heart.gif.png",
    "sourceCrop": [0.0, 0.0, 1.0, 1.0],
    "defaultFitMode": "stretch"
  },
  {
    "id": "win60-sakura-ruby",
    "name": "WIN60 HE 🌸 Hoa Anh Đào & Tim Ruby",
    "file": "WIN60_HE_Sakura_Crystal_Ruby.gif",
    "url": "studio-gifs/WIN60_HE_Sakura_Crystal_Ruby.gif",
    "posterUrl": "studio-gifs/WIN60_HE_Sakura_Crystal_Ruby.gif.png",
    "sourceCrop": [0.0, 0.0, 1.0, 1.0],
    "defaultFitMode": "stretch"
  },
  {
    "id": "win60-ice-burning-heart",
    "name": "WIN60 HE ❄ Băng Pha Lê & Tim Rực Lửa",
    "file": "WIN60_HE_Ice_Crystal_Burning_Heart.gif",
    "url": "studio-gifs/WIN60_HE_Ice_Crystal_Burning_Heart.gif",
    "posterUrl": "studio-gifs/WIN60_HE_Ice_Crystal_Burning_Heart.gif.png",
    "sourceCrop": [0.0, 0.0, 1.0, 1.0],
    "defaultFitMode": "stretch"
  },
  {
    "id": "win60-crystal-spiral-heart",
    "name": "WIN60 HE 🌀 Xoắn Ốc Pha Lê & Tim Đỏ",
    "file": "WIN60_HE_Crystal_Spiral_Ruby_Heart.gif",
    "url": "studio-gifs/WIN60_HE_Crystal_Spiral_Ruby_Heart.gif",
    "posterUrl": "studio-gifs/WIN60_HE_Crystal_Spiral_Ruby_Heart.gif.png",
    "sourceCrop": [0.0, 0.0, 1.0, 1.0],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-0",
    "name": "AULA F75 02 Space Invaders GIF Light",
    "file": "AULA_F75_02_Space_Invaders_GIF_Light.gif",
    "url": "studio-gifs/AULA_F75_02_Space_Invaders_GIF_Light.gif",
    "posterUrl": "studio-gifs/AULA_F75_02_Space_Invaders_GIF_Light.gif.png",
    "sourceCrop": [
      0.0033,
      0.0088,
      0.9322,
      0.9824
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-1",
    "name": "AULA F75 03 Domino Cascade GIF Light",
    "file": "AULA_F75_03_Domino_Cascade_GIF_Light.gif",
    "url": "studio-gifs/AULA_F75_03_Domino_Cascade_GIF_Light.gif",
    "posterUrl": "studio-gifs/AULA_F75_03_Domino_Cascade_GIF_Light.gif.png",
    "sourceCrop": [
      0.0033,
      0.0088,
      0.9933,
      0.9824
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-2",
    "name": "AULA F75 04 Fire And Ice GIF Light",
    "file": "AULA_F75_04_Fire_and_Ice_GIF_Light.gif",
    "url": "studio-gifs/AULA_F75_04_Fire_and_Ice_GIF_Light.gif",
    "posterUrl": "studio-gifs/AULA_F75_04_Fire_and_Ice_GIF_Light.gif.png",
    "sourceCrop": [
      0.0033,
      0.0088,
      0.9933,
      0.9824
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-3",
    "name": "AULA F75 12 Thunderbolt GIF Light",
    "file": "AULA_F75_12_Thunderbolt_GIF_Light.gif",
    "url": "studio-gifs/AULA_F75_12_Thunderbolt_GIF_Light.gif",
    "posterUrl": "studio-gifs/AULA_F75_12_Thunderbolt_GIF_Light.gif.png",
    "sourceCrop": [
      0.0033,
      0.0088,
      0.9933,
      0.9824
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-4",
    "name": "AULA F75 14 Neon Butterfly GIF Light",
    "file": "AULA_F75_14_Neon_Butterfly_GIF_Light.gif",
    "url": "studio-gifs/AULA_F75_14_Neon_Butterfly_GIF_Light.gif",
    "posterUrl": "studio-gifs/AULA_F75_14_Neon_Butterfly_GIF_Light.gif.png",
    "sourceCrop": [
      0.1,
      0.009,
      0.8,
      0.92
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-5",
    "name": "AULA F75 15 Cosmic Portal GIF Light",
    "file": "AULA_F75_15_Cosmic_Portal_GIF_Light.gif",
    "url": "studio-gifs/AULA_F75_15_Cosmic_Portal_GIF_Light.gif",
    "posterUrl": "studio-gifs/AULA_F75_15_Cosmic_Portal_GIF_Light.gif.png",
    "sourceCrop": [
      0.0033,
      0.0088,
      0.9933,
      0.9824
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-6",
    "name": "AULA F75 16 Heartbeat ECG V4",
    "file": "AULA_F75_16_Heartbeat_ECG_V4.gif",
    "url": "studio-gifs/AULA_F75_16_Heartbeat_ECG_V4.gif",
    "posterUrl": "studio-gifs/AULA_F75_16_Heartbeat_ECG_V4.gif.png",
    "sourceCrop": [
      0.0033,
      0.0088,
      0.9933,
      0.9824
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-7",
    "name": "Heartbeat ECG V4",
    "file": "AULA_S75_PRO_16_Heartbeat_ECG_V4.gif",
    "url": "studio-gifs/AULA_S75_PRO_16_Heartbeat_ECG_V4.gif",
    "posterUrl": "studio-gifs/AULA_S75_PRO_16_Heartbeat_ECG_V4.gif.png",
    "sourceCrop": [
      0.0033,
      0.0088,
      0.9933,
      0.9824
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-8",
    "name": "Neon Serpent",
    "file": "AULA_S75_PRO_17_Neon_Serpent.gif",
    "url": "studio-gifs/AULA_S75_PRO_17_Neon_Serpent.gif",
    "posterUrl": "studio-gifs/AULA_S75_PRO_17_Neon_Serpent.gif.png",
    "sourceCrop": [
      0.0033,
      0.0088,
      0.9933,
      0.9824
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-9",
    "name": "Aurora Borealis",
    "file": "AULA_S75_PRO_18_Aurora_Borealis.gif",
    "url": "studio-gifs/AULA_S75_PRO_18_Aurora_Borealis.gif",
    "posterUrl": "studio-gifs/AULA_S75_PRO_18_Aurora_Borealis.gif.png",
    "sourceCrop": [
      0.0033,
      0.0088,
      0.9933,
      0.9824
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-10",
    "name": "Matrix Rain",
    "file": "AULA_S75_PRO_19_Matrix_Rain.gif",
    "url": "studio-gifs/AULA_S75_PRO_19_Matrix_Rain.gif",
    "posterUrl": "studio-gifs/AULA_S75_PRO_19_Matrix_Rain.gif.png",
    "sourceCrop": [
      0.0033,
      0.0088,
      0.9933,
      0.9824
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-11",
    "name": "Supernova",
    "file": "AULA_S75_PRO_20_Supernova.gif",
    "url": "studio-gifs/AULA_S75_PRO_20_Supernova.gif",
    "posterUrl": "studio-gifs/AULA_S75_PRO_20_Supernova.gif.png",
    "sourceCrop": [
      0.0033,
      0.0088,
      0.9933,
      0.9824
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-12",
    "name": "Fire And Ice",
    "file": "AULA_S75_PRO_21_Fire_and_Ice.gif",
    "url": "studio-gifs/AULA_S75_PRO_21_Fire_and_Ice.gif",
    "posterUrl": "studio-gifs/AULA_S75_PRO_21_Fire_and_Ice.gif.png",
    "sourceCrop": [
      0.0033,
      0.0088,
      0.9933,
      0.9824
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-13",
    "name": "Sakura Bloom",
    "file": "AULA_S75_PRO_22_Sakura_Bloom.gif",
    "url": "studio-gifs/AULA_S75_PRO_22_Sakura_Bloom.gif",
    "posterUrl": "studio-gifs/AULA_S75_PRO_22_Sakura_Bloom.gif.png",
    "sourceCrop": [
      0.06,
      0.009,
      0.88,
      0.982
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-14",
    "name": "Thunderstorm",
    "file": "AULA_S75_PRO_23_Thunderstorm.gif",
    "url": "studio-gifs/AULA_S75_PRO_23_Thunderstorm.gif",
    "posterUrl": "studio-gifs/AULA_S75_PRO_23_Thunderstorm.gif.png",
    "sourceCrop": [
      0.0033,
      0.0088,
      0.9933,
      0.9824
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-15",
    "name": "Pixel Invader",
    "file": "AULA_S75_PRO_24_Pixel_Invader.gif",
    "url": "studio-gifs/AULA_S75_PRO_24_Pixel_Invader.gif",
    "posterUrl": "studio-gifs/AULA_S75_PRO_24_Pixel_Invader.gif.png",
    "sourceCrop": [
      0.0033,
      0.0088,
      0.9933,
      0.9824
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-16",
    "name": "Ocean Tide",
    "file": "AULA_S75_PRO_25_Ocean_Tide.gif",
    "url": "studio-gifs/AULA_S75_PRO_25_Ocean_Tide.gif",
    "posterUrl": "studio-gifs/AULA_S75_PRO_25_Ocean_Tide.gif.png",
    "sourceCrop": [
      0.003,
      0.009,
      0.994,
      0.982
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-17",
    "name": "Fireworks Festival",
    "file": "AULA_S75_PRO_26_Fireworks_Festival.gif",
    "url": "studio-gifs/AULA_S75_PRO_26_Fireworks_Festival.gif",
    "posterUrl": "studio-gifs/AULA_S75_PRO_26_Fireworks_Festival.gif.png",
    "sourceCrop": [
      0.0033,
      0.0088,
      0.9933,
      0.9824
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-18",
    "name": "Cyber Heartbeat V2 AULA F75 Infinite",
    "file": "Cyber_Heartbeat_V2_AULA_F75_Infinite.gif",
    "url": "studio-gifs/Cyber_Heartbeat_V2_AULA_F75_Infinite.gif",
    "posterUrl": "studio-gifs/Cyber_Heartbeat_V2_AULA_F75_Infinite.gif.png",
    "sourceCrop": [
      0.0011,
      0.0029,
      0.9978,
      0.9941
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-19",
    "name": "Cyber Heartbeat V2 HERO68 HE Infinite",
    "file": "Cyber_Heartbeat_V2_HERO68_HE_Infinite.gif",
    "url": "studio-gifs/Cyber_Heartbeat_V2_HERO68_HE_Infinite.gif",
    "posterUrl": "studio-gifs/Cyber_Heartbeat_V2_HERO68_HE_Infinite.gif.png",
    "sourceCrop": [
      0.0011,
      0.0036,
      0.9978,
      0.9929
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-20",
    "name": "Cyber Heartbeat V2 MAD60 HE V2 Infinite",
    "file": "Cyber_Heartbeat_V2_MAD60_HE_V2_Infinite.gif",
    "url": "studio-gifs/Cyber_Heartbeat_V2_MAD60_HE_V2_Infinite.gif",
    "posterUrl": "studio-gifs/Cyber_Heartbeat_V2_MAD60_HE_V2_Infinite.gif",
    "sourceCrop": [
      0.0011,
      0.0033,
      0.9978,
      0.9933
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-21",
    "name": "Cyber Heartbeat V2 WIN60 HE Infinite",
    "file": "Cyber_Heartbeat_V2_WIN60_HE_Infinite.gif",
    "url": "studio-gifs/Cyber_Heartbeat_V2_WIN60_HE_Infinite.gif",
    "posterUrl": "studio-gifs/Cyber_Heartbeat_V2_WIN60_HE_Infinite.gif.png",
    "sourceCrop": [
      0.0022,
      0.0067,
      0.9967,
      0.99
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-22",
    "name": "Cyber Heartbeat V2",
    "file": "GravaStar_K1_Cyber_Heartbeat_V2.gif",
    "url": "studio-gifs/GravaStar_K1_Cyber_Heartbeat_V2.gif",
    "posterUrl": "studio-gifs/GravaStar_K1_Cyber_Heartbeat_V2.gif",
    "sourceCrop": [
      0.0011,
      0.0029,
      0.9978,
      0.9943
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-23",
    "name": "Heartbeat ECG V2",
    "file": "GravaStar_K1_Heartbeat_ECG_V2.gif",
    "url": "studio-gifs/GravaStar_K1_Heartbeat_ECG_V2.gif",
    "posterUrl": "studio-gifs/GravaStar_K1_Heartbeat_ECG_V2.gif",
    "sourceCrop": [
      0.0033,
      0.0086,
      0.9933,
      0.9829
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-24",
    "name": "HERO68 HE 05 Ocean Tide",
    "file": "HERO68_HE_05_Ocean_Tide.gif",
    "url": "studio-gifs/HERO68_HE_05_Ocean_Tide.gif",
    "posterUrl": "studio-gifs/HERO68_HE_05_Ocean_Tide.gif.png",
    "sourceCrop": [
      0.0011,
      0.0036,
      0.9978,
      0.9929
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-25",
    "name": "HERO68 HE Cyber Heartbeat V2",
    "file": "HERO68_HE_Cyber_Heartbeat_V2.gif",
    "url": "studio-gifs/HERO68_HE_Cyber_Heartbeat_V2.gif",
    "posterUrl": "studio-gifs/HERO68_HE_Cyber_Heartbeat_V2.gif.png",
    "sourceCrop": [
      0.0011,
      0.0036,
      0.9978,
      0.9929
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-26",
    "name": "HERO68 HE HeartBeat ECG",
    "file": "HERO68_HE_HeartBeat_ECG.gif",
    "url": "studio-gifs/HERO68_HE_HeartBeat_ECG.gif",
    "posterUrl": "studio-gifs/HERO68_HE_HeartBeat_ECG.gif.png",
    "sourceCrop": [
      0.0011,
      0.0036,
      0.9978,
      0.9929
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-27",
    "name": "MAD60 HE V2 Heartbeat ECG V4",
    "file": "MAD60_HE_V2_Heartbeat_ECG_V4.gif",
    "url": "studio-gifs/MAD60_HE_V2_Heartbeat_ECG_V4.gif",
    "posterUrl": "studio-gifs/MAD60_HE_V2_Heartbeat_ECG_V4.gif",
    "sourceCrop": [
      0.0022,
      0.0067,
      0.9967,
      0.99
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-28",
    "name": "WIN60HE Crimson Protocol GIF Light",
    "file": "WIN60HE_Crimson_Protocol_GIF_Light.gif",
    "url": "studio-gifs/WIN60HE_Crimson_Protocol_GIF_Light.gif",
    "posterUrl": "studio-gifs/WIN60HE_Crimson_Protocol_GIF_Light.gif.png",
    "sourceCrop": [
      0.0044,
      0.0133,
      0.9922,
      0.9767
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-29",
    "name": "WIN60HE Galaxy Core GIF Light",
    "file": "WIN60HE_Galaxy_Core_GIF_Light.gif",
    "url": "studio-gifs/WIN60HE_Galaxy_Core_GIF_Light.gif",
    "posterUrl": "studio-gifs/WIN60HE_Galaxy_Core_GIF_Light.gif.png",
    "sourceCrop": [
      0.0044,
      0.0133,
      0.9922,
      0.9767
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-30",
    "name": "WIN60HE Neon Rift GIF Light",
    "file": "WIN60HE_Neon_Rift_GIF_Light.gif",
    "url": "studio-gifs/WIN60HE_Neon_Rift_GIF_Light.gif",
    "posterUrl": "studio-gifs/WIN60HE_Neon_Rift_GIF_Light.gif.png",
    "sourceCrop": [
      0.0044,
      0.0133,
      0.9922,
      0.9767
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-31",
    "name": "Heartbeat GIF Light",
    "file": "WIN60HE_Pixel_Heartbeat_GIF_Light.gif",
    "url": "studio-gifs/WIN60HE_Pixel_Heartbeat_GIF_Light.gif",
    "posterUrl": "studio-gifs/WIN60HE_Pixel_Heartbeat_GIF_Light.gif.png",
    "sourceCrop": [
      0.0044,
      0.0133,
      0.9922,
      0.9767
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-32",
    "name": "Tetris Max",
    "file": "WIN60HE_Pixel_Tetris_Max_900x300.gif",
    "url": "studio-gifs/WIN60HE_Pixel_Tetris_Max_900x300.gif",
    "posterUrl": "studio-gifs/WIN60HE_Pixel_Tetris_Max_900x300.gif.png",
    "sourceCrop": [
      0.0044,
      0.0133,
      0.9922,
      0.9767
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-33",
    "name": "WIN60HE Thunder Storm GIF Light",
    "file": "WIN60HE_Thunder_Storm_GIF_Light.gif",
    "url": "studio-gifs/WIN60HE_Thunder_Storm_GIF_Light.gif",
    "posterUrl": "studio-gifs/WIN60HE_Thunder_Storm_GIF_Light.gif.png",
    "sourceCrop": [
      0.0044,
      0.0133,
      0.9922,
      0.9767
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-34",
    "name": "WIN60 HE 16 Heartbeat ECG V4",
    "file": "WIN60_HE_16_Heartbeat_ECG_V4.gif",
    "url": "studio-gifs/WIN60_HE_16_Heartbeat_ECG_V4.gif",
    "posterUrl": "studio-gifs/WIN60_HE_16_Heartbeat_ECG_V4.gif.png",
    "sourceCrop": [
      0.0022,
      0.0067,
      0.9967,
      0.99
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-35",
    "name": "WIN60 HE Fireworks Festival V2",
    "file": "WIN60_HE_Fireworks_Festival_V2.gif",
    "url": "studio-gifs/WIN60_HE_Fireworks_Festival_V2.gif",
    "posterUrl": "studio-gifs/WIN60_HE_Fireworks_Festival_V2.gif.png",
    "sourceCrop": [
      0.0022,
      0.0067,
      0.9967,
      0.99
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-36",
    "name": "Cầu vồng",
    "file": "cau-vong.gif",
    "url": "studio-gifs/cau-vong.gif",
    "posterUrl": "studio-gifs/cau-vong.gif.png",
    "sourceCrop": [
      0.0,
      0.0,
      1.0,
      1.0
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-38",
    "name": "Kiem Tra Mau",
    "file": "kiem-tra-mau.gif",
    "url": "studio-gifs/kiem-tra-mau.gif",
    "posterUrl": "studio-gifs/kiem-tra-mau.gif.png",
    "sourceCrop": [
      0.0,
      0.0,
      1.0,
      1.0
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-39",
    "name": "Kiểm tra vị trí",
    "file": "kiem-tra-vi-tri.gif",
    "url": "studio-gifs/kiem-tra-vi-tri.gif",
    "posterUrl": "studio-gifs/kiem-tra-vi-tri.gif.png",
    "sourceCrop": [
      0.0133,
      0.04,
      0.9667,
      0.93
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-40",
    "name": "Xoắn ốc trái tim",
    "file": "xoan-oc-trai-tim.gif",
    "url": "studio-gifs/xoan-oc-trai-tim.gif",
    "posterUrl": "studio-gifs/xoan-oc-trai-tim.gif.png",
    "sourceCrop": [
      0.0,
      0.0,
      1.0,
      1.0
    ],
    "defaultFitMode": "stretch"
  },
  {
    "id": "ks-gif-41",
    "name": "Xoan Oc Trang Trai Tim Do",
    "file": "xoan-oc-trang-trai-tim-do.gif",
    "url": "studio-gifs/xoan-oc-trang-trai-tim-do.gif",
    "posterUrl": "studio-gifs/xoan-oc-trang-trai-tim-do.gif.png",
    "sourceCrop": [
      0.0,
      0.0,
      1.0,
      1.0
    ],
    "defaultFitMode": "stretch"
  }
];
