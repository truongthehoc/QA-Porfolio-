/**
 * ============================================================================
 * CẤU HÌNH PORTFOLIO SONG NGỮ (VIE / ENG) — CHỈNH SỬA TẠI ĐÂY
 * ============================================================================
 * Cách thay ảnh thật của bạn:
 * 1. Copy ảnh vào thư mục: public/photos/
 * 2. Cập nhật đường dẫn `src: '/photos/ten-anh-cua-ban.jpg'` trong mảng `PHOTOS`
 * ============================================================================
 */

import type { OptimizedImageMeta } from '../services/imageOptimizer'

export type Language = 'vi' | 'en'

export interface LocalizedText {
  vi: string
  en: string
}

export type PhotoCategory = string

export type PhotoAspect = 'portrait' | 'landscape' | 'square'

export interface PhotoItem {
  id: string
  title: LocalizedText
  category: string
  src: string
  thumbSrc?: string
  blurDataUrl?: string
  imageMeta?: OptimizedImageMeta
  aspect: PhotoAspect
  year: string
  location: LocalizedText
  camera: string
  lens: string
  settings: string
  story: LocalizedText
  featuredInHero?: boolean
}

export const BRAND = {
  name: 'Quang Anh',
  monogram: 'QA',
  faviconSrc: '',
  pageTitle: {
    vi: 'Quang Anh — Nhiếp ảnh Đời thường, Chân dung & Em bé',
    en: 'Quang Anh — Street, Editorial Portrait & Children Photography',
  },
  tagline: {
    vi: 'Lưu giữ ánh sáng tự nhiên và những khoảnh khắc chân thực nhất của con người.',
    en: 'Preserving natural light and honest human moments that endure.',
  },
  location: {
    vi: 'Hà Nội & TP. Hồ Chí Minh',
    en: 'Hanoi & Ho Chi Minh City',
  },
  email: 'hello@quanganh.photo',
  phone: '+84 912 345 678',
  instagram: 'https://instagram.com',
  instagramHandle: '@quanganh.frames',
  facebook: 'https://facebook.com',
  copyrightYear: '2026',
}

export const UI_COPY = {
  nav: {
    home: { vi: 'TRANG CHỦ', en: 'HOME' },
    about: { vi: 'VỀ TÔI', en: 'ABOUT' },
    works: { vi: 'TÁC PHẨM', en: 'WORKS' },
    contact: { vi: 'LIÊN HỆ', en: 'CONTACT' },
    ariaNav: { vi: 'Điều hướng chính', en: 'Main navigation' },
    openMenu: { vi: 'Mở menu', en: 'Open menu' },
    closeMenu: { vi: 'Đóng menu', en: 'Close menu' },
    langToggle: { vi: 'Chuyển đổi ngôn ngữ Việt / Anh', en: 'Switch language VIE / ENG' },
  },
  hero: {
    viewWork: { vi: 'XEM TÁC PHẨM', en: 'VIEW WORK' },
    collection: { vi: 'ALBUM ẢNH', en: 'PHOTO ALBUM' },
    slideTablist: { vi: 'Điều khiển trang Album động', en: 'Dynamic album controls' },
    dynamicAlbumBadge: { vi: 'ALBUM ĐỘNG', en: 'LIVING ALBUM' },
    shuffle: { vi: 'Đổi ngẫu nhiên', en: 'Shuffle spread' },
    pause: { vi: 'Tạm dừng', en: 'Pause album' },
    play: { vi: 'Chạy tự động', en: 'Play album' },
    fullscreen: { vi: 'Trình chiếu', en: 'Slideshow' },
    portraitFrame: { vi: 'ảnh dọc', en: 'portrait' },
    landscapeFrame: { vi: 'ảnh ngang', en: 'landscape' },
    spreadLabel: { vi: 'Trang', en: 'Spread' },
  },
  about: {
    cta: { vi: 'LIÊN HỆ CHỤP ẢNH', en: 'BOOK A SESSION' },
  },
  works: {
    headingLead: { vi: 'Album', en: 'Dynamic' },
    headingAccent: { vi: 'tác phẩm', en: 'Album' },
    filterLabel: { vi: 'Lọc tác phẩm theo thể loại', en: 'Filter works by category' },
    autoFlow: { vi: 'Dòng chảy', en: 'Auto Flow' },
    albumSpreads: { vi: 'Trang Album', en: 'Album Pages' },
    gridView: { vi: 'Lưới ảnh', en: 'Grid View' },
    shufflePages: { vi: 'Xáo trộn trang', en: 'Shuffle Pages' },
    fullscreenCta: { vi: 'TRÌNH CHIẾU ALBUM TOÀN MÀN HÌNH', en: 'FULLSCREEN ALBUM SHOW' },
  },
  lightbox: {
    startSlideshow: { vi: 'Trình chiếu tự động', en: 'Auto Slideshow' },
    stopSlideshow: { vi: 'Dừng trình chiếu', en: 'Pause Slideshow' },
    close: { vi: 'Đóng khung xem ảnh', en: 'Close lightbox' },
    prev: { vi: 'Xem ảnh trước', en: 'Previous photo' },
    next: { vi: 'Xem ảnh tiếp theo', en: 'Next photo' },
    location: { vi: 'Địa điểm', en: 'Location' },
    camera: { vi: 'Thân máy', en: 'Camera' },
    lens: { vi: 'Ống kính', en: 'Lens' },
    settings: { vi: 'Thông số', en: 'Settings' },
  },
  footer: {
    latestPhotos: { vi: 'Ảnh mới nhất', en: 'Latest Photos' },
    contacts: { vi: 'Liên hệ', en: 'Contacts' },
    phoneLabel: { vi: 'Điện thoại:', en: 'Phone:' },
    emailLabel: { vi: 'Email:', en: 'Email:' },
    locationLabel: { vi: 'Khu vực:', en: 'Location:' },
    copyright: {
      vi: 'Bản quyền hình ảnh thuộc tác giả.',
      en: 'All photography rights reserved.',
    },
    backToTop: { vi: 'Về đầu trang', en: 'Back to top' },
  },
}

export const CATEGORIES: {
  id: PhotoCategory
  shortLabel: LocalizedText
  description: LocalizedText
}[] = [
  {
    id: 'all',
    shortLabel: { vi: 'Tất cả', en: 'All' },
    description: {
      vi: 'Toàn bộ những khung hình tuyển chọn từ phòng trưng bày cá nhân.',
      en: 'Complete curated frames from the personal exhibition.',
    },
  },
  {
    id: 'portrait',
    shortLabel: { vi: 'Chân dung & Thời trang', en: 'Portrait & Fashion' },
    description: {
      vi: 'Ánh sáng tĩnh tại, phom dáng tối giản và thần thái tự nhiên của nhân vật.',
      en: 'Quiet natural light, sculptural minimalism, and authentic poise.',
    },
  },
  {
    id: 'street',
    shortLabel: { vi: 'Đường phố & Đời thường', en: 'Street & Documentary' },
    description: {
      vi: 'Những lát cắt ngẫu hứng của nhịp sống đô thị qua ánh nắng sớm và cơn mưa chiều.',
      en: 'Unscripted slices of everyday life painted by morning light and passing rain.',
    },
  },
  {
    id: 'baby',
    shortLabel: { vi: 'Em bé', en: 'Children' },
    description: {
      vi: 'Nụ cười trong veo, cái nắm tay bé nhỏ và sự hồn nhiên không thể lặp lại của tuổi thơ.',
      en: 'Pure laughter, tiny hands, and fleeting moments of childhood innocence.',
    },
  },
]

export const ABOUT = {
  eyebrow: { vi: 'VỀ TÔI', en: 'ABOUT ME' },
  headingLead: {
    vi: 'Xin chào, tôi là Quang Anh,',
    en: "My name is Quang Anh, I'm a",
  },
  headingAccent: {
    vi: 'Nhiếp ảnh gia.',
    en: 'Photographer.',
  },
  // Thay đường dẫn dưới đây bằng ảnh chân dung của bạn (copy vào public/photos/)
  portraitSrc: '/photos/portrait-02.jpg',
  paragraphs: {
    vi: [
      'Tôi là một người kể chuyện bằng ánh sáng tự nhiên. Công việc của tôi xoay quanh ba không gian tưởng chừng rất khác nhau nhưng lại chung một điểm chạm: sự chân thật.',
      'Trên phố, tôi chờ đợi khoảnh khắc ánh nắng nghiêng qua bức tường cũ và một bóng người vừa kịp bước qua. Trong những buổi chụp chân dung thời trang, tôi tối giản bối cảnh để thần thái nhân vật lên tiếng. Còn khi bấm máy cho các em bé, tôi luôn giữ sự nhẹ nhàng và kiên nhẫn để nụ cười hồn nhiên nhất tự tìm đến ống kính.',
    ],
    en: [
      'I am a visual storyteller drawn to natural light. My work moves across three distinct worlds united by one quiet thread: honesty.',
      'On the street, I wait for morning sunlight to brush an old wall just as a solitary figure steps into frame. In editorial portraiture, I strip away distraction so presence and form speak for themselves. And when photographing children, I step back patiently so genuine laughter finds the lens on its own.',
    ],
  },
  stats: [
    {
      value: 140,
      suffix: '+',
      label: { vi: 'Bộ ảnh đã thực hiện', en: 'Completed Sessions' },
      enabled: true,
    },
    {
      value: 6,
      suffix: '+',
      label: { vi: 'Năm cầm máy', en: 'Years Behind the Lens' },
      enabled: true,
    },
    {
      value: 230,
      suffix: '+',
      label: { vi: 'Khách hàng & Gia đình', en: 'Happy Clients & Families' },
      enabled: true,
    },
  ],
}

export const PHOTOS: PhotoItem[] = [
  {
    id: 'p-01',
    title: { vi: 'Nắng qua vòm bê tông', en: 'Sunlight Through Concrete Arch' },
    category: 'portrait',
    src: '/photos/portrait-01.jpg',
    aspect: 'portrait',
    year: '2026',
    location: { vi: 'Thảo Điền, TP. Hồ Chí Minh', en: 'Thao Dien, Ho Chi Minh City' },
    camera: 'Sony A7R V',
    lens: 'FE 50mm f/1.2 GM',
    settings: '50mm, f/2.0, 1/800s, ISO 100',
    story: {
      vi: 'Ánh nắng đầu giờ sáng đổ nghiêng qua mảng tường thô, làm nổi bật chất liệu vải lanh và nét tĩnh lặng của nhân vật.',
      en: 'Early morning light spills diagonally across raw concrete, illuminating natural linen textures and quiet stillness.',
    },
    featuredInHero: true,
  },
  {
    id: 's-01',
    title: { vi: 'Buổi sớm dưới tán đa', en: 'Morning Beneath the Banyan' },
    category: 'street',
    src: '/photos/street-01.jpg',
    aspect: 'landscape',
    year: '2025',
    location: { vi: 'Phố Phan Đình Phùng, Hà Nội', en: 'Phan Dinh Phung St., Hanoi' },
    camera: 'Leica Q3',
    lens: 'Summilux 28mm f/1.7',
    settings: '28mm, f/4.0, 1/500s, ISO 160',
    story: {
      vi: 'Chỉ mất vài giây để vệt nắng sớm chạm vào mảng tường vàng cũ đúng lúc chiếc xe đạp lướt qua.',
      en: 'A fleeting moment when golden sunrise grazed the weathered ochre wall just as a lone cyclist glided through.',
    },
    featuredInHero: true,
  },
  {
    id: 'b-01',
    title: { vi: 'Tiếng cười bên khung cửa trắng', en: 'Laughter by the White Window' },
    category: 'baby',
    src: '/photos/baby-01.jpg',
    aspect: 'portrait',
    year: '2026',
    location: { vi: 'Tây Hồ, Hà Nội', en: 'West Lake, Hanoi' },
    camera: 'Sony A7R V',
    lens: 'FE 50mm f/1.2 GM',
    settings: '50mm, f/1.6, 1/1000s, ISO 200',
    story: {
      vi: 'Không sắp đặt, không đèn flash — chỉ có gió sớm thổi nhẹ qua rèm voan trắng và tiếng cười giòn tan của bé.',
      en: 'Unposed and unlit by flash — only soft morning breeze through sheer curtains and effortless childhood joy.',
    },
    featuredInHero: true,
  },
  {
    id: 'p-03',
    title: { vi: 'Nhịp bước trên cầu thang đá', en: 'Movement on Stone Steps' },
    category: 'portrait',
    src: '/photos/portrait-03.jpg',
    aspect: 'landscape',
    year: '2026',
    location: { vi: 'Bảo tàng Mỹ thuật, TP. Hồ Chí Minh', en: 'Fine Arts Museum, HCMC' },
    camera: 'Sony A7R V',
    lens: 'FE 35mm f/1.4 GM',
    settings: '35mm, f/2.8, 1/640s, ISO 125',
    story: {
      vi: 'Sự đối lập giữa độ mềm mại của lụa đen và hình khối kiến trúc đá sáng tạo nên nhịp điệu thị giác êm dịu.',
      en: 'Flowing charcoal silk meets pale architectural stone, composing a calm rhythm of light and form.',
    },
    featuredInHero: true,
  },
  {
    id: 's-02',
    title: { vi: 'Ngã tư sau cơn mưa rào', en: 'Crosswalk After the Rain' },
    category: 'street',
    src: '/photos/street-02.jpg',
    aspect: 'landscape',
    year: '2025',
    location: { vi: 'Quận 1, TP. Hồ Chí Minh', en: 'District 1, Ho Chi Minh City' },
    camera: 'Leica Q3',
    lens: 'Summilux 28mm f/1.7',
    settings: '28mm, f/5.6, 1/320s, ISO 400',
    story: {
      vi: 'Mặt đường ướt biến thành tấm gương phản chiếu nhịp bước hối hả của thành phố trong sắc đơn sắc tương phản.',
      en: 'Rain-slicked asphalt turns into a monochrome mirror reflecting umbrellas and city footsteps in motion.',
    },
    featuredInHero: true,
  },
  {
    id: 'b-02',
    title: { vi: 'Đuổi theo bong bóng chiều', en: 'Chasing Afternoon Bubbles' },
    category: 'baby',
    src: '/photos/baby-02.jpg',
    aspect: 'landscape',
    year: '2025',
    location: { vi: 'Công viên Yên Sở, Hà Nội', en: 'Yen So Park, Hanoi' },
    camera: 'Sony A7R V',
    lens: 'FE 85mm f/1.4 GM II',
    settings: '85mm, f/1.8, 1/1600s, ISO 100',
    story: {
      vi: 'Khoảnh khắc nắng cuối ngày xuyên qua những quả bóng xà phòng lấp lánh ngay trước ánh mắt reo vui của bé.',
      en: 'Late-afternoon sun catching iridescent soap bubbles drifting through a child’s delighted laughter.',
    },
    featuredInHero: true,
  },
  {
    id: 'p-02',
    title: { vi: 'Bóng rèm trưa', en: 'Midday Curtain Shadows' },
    category: 'portrait',
    src: '/photos/portrait-02.jpg',
    aspect: 'portrait',
    year: '2025',
    location: { vi: 'Studio ánh sáng tự nhiên, Hà Nội', en: 'Daylight Studio, Hanoi' },
    camera: 'Sony A7R V',
    lens: 'FE 85mm f/1.4 GM II',
    settings: '85mm, f/2.0, 1/400s, ISO 160',
    story: {
      vi: 'Một khung hình tĩnh lặng khai thác lớp bóng mềm của rèm cửa in trên tường vôi trắng.',
      en: 'An intimate daylight study shaped by delicate curtain shadows falling across white plaster.',
    },
  },
  {
    id: 's-03',
    title: { vi: 'Ly cà phê đầu ngõ', en: 'Morning Coffee in the Alley' },
    category: 'street',
    src: '/photos/street-03.jpg',
    aspect: 'portrait',
    year: '2025',
    location: { vi: 'Phố cổ Hà Nội', en: 'Hanoi Old Quarter' },
    camera: 'Leica Q3',
    lens: 'Summilux 28mm f/1.7',
    settings: '28mm, f/2.2, 1/250s, ISO 320',
    story: {
      vi: 'Tia nắng xiên len qua con ngõ nhỏ, chạm đúng làn hơi nóng bốc lên từ ấm pha cà phê quen thuộc mỗi sáng.',
      en: 'Diagonal sunrise cuts through a narrow alley, lighting rising steam over a quiet morning brew.',
    },
  },
  {
    id: 'b-03',
    title: { vi: 'Cái nắm tay đầu đời', en: 'First Gentle Grasp' },
    category: 'baby',
    src: '/photos/baby-03.jpg',
    aspect: 'square',
    year: '2026',
    location: { vi: 'Tại nhà riêng, Hà Nội', en: 'Private Home, Hanoi' },
    camera: 'Sony A7R V',
    lens: 'FE 50mm f/1.2 GM',
    settings: '50mm, f/2.0, 1/250s, ISO 250',
    story: {
      vi: 'Những ngón tay bé xíu siết nhẹ ngón tay cha mẹ giữa ánh sáng dịu êm bên khung cửa sổ buổi sáng.',
      en: 'Tiny newborn fingers curling gently around a parent’s hand in serene morning window light.',
    },
  },
  {
    id: 'p-04',
    title: { vi: 'Khung cửa ngày mưa', en: 'Rain-Kissed Window' },
    category: 'portrait',
    src: '/photos/portrait-04.jpg',
    aspect: 'portrait',
    year: '2025',
    location: { vi: 'Đà Lạt', en: 'Da Lat Highlands' },
    camera: 'Sony A7R V',
    lens: 'FE 50mm f/1.2 GM',
    settings: '50mm, f/1.4, 1/320s, ISO 400',
    story: {
      vi: 'Hơi sương và những giọt mưa trên mặt kính tạo nên lớp mờ tự nhiên, giữ trọn chiều sâu ánh mắt nhân vật.',
      en: 'Soft mist and raindrops across café glass create an organic frame around a quiet, reflective gaze.',
    },
  },
  {
    id: 's-04',
    title: { vi: 'Giờ xanh bên bến nước', en: 'Blue Hour by the Promenade' },
    category: 'street',
    src: '/photos/street-04.jpg',
    aspect: 'landscape',
    year: '2026',
    location: { vi: 'Bến Bạch Đằng, TP. Hồ Chí Minh', en: 'Bach Dang Wharf, HCMC' },
    camera: 'Leica Q3',
    lens: 'Summilux 28mm f/1.7',
    settings: '28mm, f/2.0, 1/125s, ISO 800',
    story: {
      vi: 'Khoảng thời gian ngắn ngủi khi bầu trời chuyển sang sắc lam thẫm và ô cửa phòng tranh vừa lên đèn ấm.',
      en: 'The brief stillness when twilight turns deep indigo and warm gallery windows begin to glow.',
    },
  },
  {
    id: 'b-04',
    title: { vi: 'Ánh mắt sau cánh chớp gỗ', en: 'Behind Wooden Shutters' },
    category: 'baby',
    src: '/photos/baby-04.jpg',
    aspect: 'portrait',
    year: '2026',
    location: { vi: 'Hội An', en: 'Hoi An Ancient Town' },
    camera: 'Sony A7R V',
    lens: 'FE 35mm f/1.4 GM',
    settings: '35mm, f/1.8, 1/500s, ISO 200',
    story: {
      vi: 'Sự tò mò hồn nhiên khi bé khẽ hé cánh cửa gỗ nhìn ra khoảng sân ngập nắng.',
      en: 'Wide-eyed curiosity peeking past weathered wooden shutters into a sunlit courtyard.',
    },
  },
]
