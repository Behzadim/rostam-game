// نقشه خطی خوان اول با موانع توپر (Solid) و سکوهای واقعی روی تصاویر پس‌زمینه
import bg1 from "../../assets/images/khans/khan1/khan1-bg-1.webp";
import bg2 from "../../assets/images/khans/khan1/khan1-bg-2.webp";
import bg3 from "../../assets/images/khans/khan1/khan1-bg-3.webp";

export const BASE_W = 1280;
export const BASE_H = 720;

export const KHAN_1_CONFIG = {
  id: 1,
  title: "خوان اول",
  subtitle: "ورودی ویرانه‌های باستانی",
  skyColor: "#5c89c9",
  debugHitboxes: false, // برای دیدن کادر قرمز موانع روی عکس و چک کردن دقیق جاشون، true کن

  zones: [
    // بخش ۱: ورودی ویرانه‌ها
    // toFloor: true یعنی مانع از بالای خودش تا کف زمین کاملاً توپر است و رستم از بغلش رد نمی‌شود
    {
      id: "zone_1",
      title: "ورودی ویرانه‌های باستانی",
      bgKey: "khan1_bg_1",
      bgUrl: bg1,
      floorY: 562,
      spawnLeft: { x: 140, y: 558 },
      platforms: [
        { x: 454, y: 428, width: 372, toFloor: true, oneWay: false }, // سکوی سنگی وسط (مانع توپر)
        { x: 1062, y: 407, width: 218, toFloor: true, oneWay: false }, // سکوی مرتفع راست (مانع توپر)
      ],
    },

    // بخش ۲: تندیس باستانی و آبشار
    {
      id: "zone_2",
      title: "دروازه تندیس کهن",
      bgKey: "khan1_bg_2",
      bgUrl: bg2,
      floorY: 546,
      spawnLeft: { x: 140, y: 542 },
      platforms: [
        { x: 934, y: 450, width: 346, toFloor: true, oneWay: false }, // سکوی پارچه سرخ راست (مانع توپر)
      ],
    },

    // بخش ۳: عرصه نبرد با شیر ژیان
    {
      id: "boss_arena",
      title: "عرصه نبرد شیر ژیان",
      bgKey: "khan1_bg_3",
      bgUrl: bg3,
      floorY: 562,
      spawnLeft: { x: 140, y: 558 },
      platforms: [
        { x: 506, y: 392, width: 236, height: 34, oneWay: false }, // سکوی معلق وسط (توپر از ۴ طرف، قابل پرش)
        { x: 966, y: 425, width: 314, toFloor: true, oneWay: false }, // صخره سمت راست (مانع توپر)
      ],
    },
  ],
};
