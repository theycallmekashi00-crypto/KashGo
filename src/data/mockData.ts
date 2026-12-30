import {
  ActivityLogEntry,
  AdminUser,
  Announcement,
  CityName,
  Driver,
  DriverApprovalStatus,
  Passenger,
  Place,
  PricingSettings,
  PromoCode,
  Ride,
  SOSAlert,
  SupportTicket,
  VehicleType,
  WalletTransaction,
} from '../types';
import { calculateDistanceKm } from '../utils/helpers';

export const DRIVER_AVATARS = [
  '/src/assets/images/driver_avatar_tariq_1796127179185.jpg',
  '/src/assets/images/driver_avatar_bilal_1796127179715.jpg',
  '/src/assets/images/driver_avatar_usman_1796127180723.jpg',
  '/src/assets/images/driver_avatar_kamran_1796127181161.jpg',
];

export const KASHMIR_HERO_IMAGE = '/src/assets/images/kashmir_valley_hero_1796127181280.jpg';

export const KASHMIR_PLACES: Place[] = [
  // Muzaffarabad (City & Nearby Villages)
  { id: 'pl-1', name: 'Chattar Park', nameUr: 'چتر پارک', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Chattar', x: 28, y: 68 },
  { id: 'pl-2', name: 'Domel Bridge', nameUr: 'دومیل پل', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Domel', x: 42, y: 54 },
  { id: 'pl-3', name: 'Kohala Bridge', nameUr: 'کوہالہ پل', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Kohala', x: 14, y: 84 },
  { id: 'pl-4', name: 'Naluchi Bridge', nameUr: 'نلوچی پل', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Naluchi', x: 35, y: 60 },
  { id: 'pl-5', name: 'Upper Adda', nameUr: 'اپر اڈہ', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Upper Adda', x: 54, y: 42 },
  { id: 'pl-6', name: 'Lower Plate', nameUr: 'لوئر پلیٹ', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Lower Plate', x: 48, y: 49 },
  { id: 'pl-7', name: 'CMH Muzaffarabad', nameUr: 'سی ایم ایچ مظفرآباد', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'CMH Road', x: 60, y: 36 },
  { id: 'pl-8', name: 'Chehla Bandi', nameUr: 'چیلہ بندی', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Chehla', x: 66, y: 24 },
  { id: 'pl-9', name: 'Red Fort (Muzaffarabad)', nameUr: 'لال قلعہ مظفرآباد', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Neelum Road', x: 52, y: 32 },
  { id: 'pl-10', name: 'AJK University King Abdullah Campus', nameUr: 'جامعہ آزاد کشمیر', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Chattar Klass', x: 22, y: 74 },
  { id: 'pl-26', name: 'Garhi Dupatta Bazaar', nameUr: 'گڑھی دوپٹہ بازار', town: 'Garhi Dupatta', city: 'Muzaffarabad', area: 'Jhelum Valley Road', x: 48, y: 52 },
  { id: 'pl-27', name: 'Garhi Dupatta Bridge', nameUr: 'گڑھی دوپٹہ پل', town: 'Garhi Dupatta', city: 'Muzaffarabad', area: 'Garhi Dupatta', x: 62, y: 42 },
  { id: 'pl-28', name: 'Chatter Klass', nameUr: 'چتر کلاس', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Chatter Klass', x: 20, y: 78 },
  { id: 'pl-29', name: 'Pattika (Naseerabad)', nameUr: 'پٹیکہ نصیرآباد', town: 'Pattika', city: 'Muzaffarabad', area: 'Neelum Road', x: 48, y: 50 },
  { id: 'pl-30', name: 'Pattika Bus Stop', nameUr: 'پٹیکہ اڈہ', town: 'Pattika', city: 'Muzaffarabad', area: 'Neelum Road', x: 66, y: 34 },
  { id: 'pl-31', name: 'Langarpura', nameUr: 'لنگرپورہ', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Langarpura', x: 74, y: 38 },
  { id: 'pl-32', name: 'Jalalabad Garden', nameUr: 'جلال آباد', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Jalalabad', x: 45, y: 39 },
  { id: 'pl-33', name: 'Tariqabad Chowk', nameUr: 'طارق آباد چوک', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Tariqabad', x: 64, y: 55 },
  { id: 'pl-34', name: 'Gojra Bypass', nameUr: 'گوجرہ بائی پاس', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Gojra', x: 38, y: 44 },
  { id: 'pl-35', name: 'Ambore Refugee Camp Stop', nameUr: 'امبور اسٹاپ', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Ambore', x: 26, y: 60 },
  { id: 'pl-36', name: 'Pir Chinasi Base / Saran', nameUr: 'پیر چناسی', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Pir Chinasi', x: 82, y: 20 },
  { id: 'pl-37', name: 'Machiara National Park Gate', nameUr: 'مچھیارہ', town: 'Pattika', city: 'Muzaffarabad', area: 'Machiara', x: 32, y: 28 },

  // Neelum Valley (Athmuqam, Sharda, Kel, Kundal Shahi, Keran)
  { id: 'pl-38', name: 'Athmuqam Main Bazaar', nameUr: 'آٹھمقام مین بازار', town: 'Athmuqam', city: 'Muzaffarabad', area: 'Neelum HQ', x: 48, y: 52 },
  { id: 'pl-39', name: 'Athmuqam Bus Stand', nameUr: 'آٹھمقام بس اسٹینڈ', town: 'Athmuqam', city: 'Muzaffarabad', area: 'Athmuqam', x: 38, y: 60 },
  { id: 'pl-40', name: 'Kundal Shahi Bazaar', nameUr: 'کنڈل شاہی', town: 'Athmuqam', city: 'Muzaffarabad', area: 'Kundal Shahi', x: 24, y: 70 },
  { id: 'pl-41', name: 'Kutton Jagran Waterfall', nameUr: 'کٹن جاگراں', town: 'Athmuqam', city: 'Muzaffarabad', area: 'Kutton', x: 20, y: 42 },
  { id: 'pl-42', name: 'Keran Valley Resort Stop', nameUr: 'کیرن نیلم', town: 'Athmuqam', city: 'Muzaffarabad', area: 'Keran', x: 64, y: 38 },
  { id: 'pl-43', name: 'Dowarian Village', nameUr: 'دواریاں', town: 'Athmuqam', city: 'Muzaffarabad', area: 'Dowarian', x: 74, y: 28 },
  { id: 'pl-44', name: 'Sharda University / Bazaar', nameUr: 'شاردہ بازار', town: 'Sharda', city: 'Muzaffarabad', area: 'Upper Neelum', x: 46, y: 52 },
  { id: 'pl-45', name: 'Kel Bus Stand', nameUr: 'کیل اڈہ', town: 'Sharda', city: 'Muzaffarabad', area: 'Kel', x: 68, y: 34 },
  { id: 'pl-46', name: 'Arang Kel Chairlift Base', nameUr: 'ارنگ کیل', town: 'Sharda', city: 'Muzaffarabad', area: 'Arang Kel', x: 78, y: 24 },
  { id: 'pl-47', name: 'Taobat Last Stop', nameUr: 'تاؤبٹ', town: 'Sharda', city: 'Muzaffarabad', area: 'Taobat', x: 86, y: 18 },

  // Jhelum Valley (Hattian Bala, Chakothi, Chikar, Chinari, Lepa)
  { id: 'pl-48', name: 'Hattian Bala Main Bazaar', nameUr: 'ہٹیاں بالا بازار', town: 'Hattian Bala', city: 'Muzaffarabad', area: 'Hattian HQ', x: 48, y: 50 },
  { id: 'pl-49', name: 'Hattian Bala Bus Stand', nameUr: 'ہٹیاں بالا بس اسٹینڈ', town: 'Hattian Bala', city: 'Muzaffarabad', area: 'Hattian Adda', x: 38, y: 58 },
  { id: 'pl-50', name: 'Chinari Bazaar', nameUr: 'چناری بازار', town: 'Hattian Bala', city: 'Muzaffarabad', area: 'Chinari', x: 66, y: 42 },
  { id: 'pl-51', name: 'Chakothi Border Terminal', nameUr: 'چکوٹھی', town: 'Hattian Bala', city: 'Muzaffarabad', area: 'Chakothi', x: 82, y: 34 },
  { id: 'pl-52', name: 'Chikar Main Bazaar', nameUr: 'چکار بازار', town: 'Hattian Bala', city: 'Muzaffarabad', area: 'Chikar', x: 30, y: 74 },
  { id: 'pl-53', name: 'Lepa Valley (Reshian Stop)', nameUr: 'لیپہ ویلی ریشیاں', town: 'Hattian Bala', city: 'Muzaffarabad', area: 'Lepa', x: 74, y: 72 },

  // Mirpur District (Mirpur, Dadyal, Chakswari, Islamgarh, Bhimber)
  { id: 'pl-11', name: 'Chowk Shaheedan', nameUr: 'چوک شہیداں', town: 'Mirpur', city: 'Mirpur', area: 'City Center', x: 50, y: 50 },
  { id: 'pl-12', name: 'Dadyal Main Bazaar', nameUr: 'ڈڈیال بازار', town: 'Dadyal', city: 'Mirpur', area: 'Dadyal', x: 48, y: 50 },
  { id: 'pl-13', name: 'Mangla Dam Viewpoint', nameUr: 'منگلا ڈیم', town: 'Mirpur', city: 'Mirpur', area: 'Mangla', x: 22, y: 78 },
  { id: 'pl-14', name: 'Sector F-1 Mirpur', nameUr: 'سیکٹر ایف ون میرپور', town: 'Mirpur', city: 'Mirpur', area: 'Sector F-1', x: 44, y: 38 },
  { id: 'pl-15', name: 'Allama Iqbal Road', nameUr: 'علامہ اقبال روڈ', town: 'Mirpur', city: 'Mirpur', area: 'Commercial', x: 58, y: 46 },
  { id: 'pl-54', name: 'MUST University Mirpur', nameUr: 'مسٹ یونیورسٹی میرپور', town: 'Mirpur', city: 'Mirpur', area: 'Sector F-2', x: 64, y: 36 },
  { id: 'pl-55', name: 'New City Mirpur', nameUr: 'نیو سٹی میرپور', town: 'Mirpur', city: 'Mirpur', area: 'New City', x: 74, y: 66 },
  { id: 'pl-56', name: 'Jatlan Head', nameUr: 'جٹلاں ہیڈ', town: 'Mirpur', city: 'Mirpur', area: 'Jatlan', x: 30, y: 84 },
  { id: 'pl-57', name: 'Khari Sharif Shrine Stop', nameUr: 'کھڑی شریف', town: 'Mirpur', city: 'Mirpur', area: 'Khari Sharif', x: 34, y: 68 },
  { id: 'pl-58', name: 'Dadyal Bus Stand / Adda', nameUr: 'ڈڈیال بس اسٹینڈ', town: 'Dadyal', city: 'Mirpur', area: 'Dadyal Adda', x: 36, y: 60 },
  { id: 'pl-59', name: 'Siakh Village (Dadyal)', nameUr: 'سیاکھ ڈڈیال', town: 'Dadyal', city: 'Mirpur', area: 'Siakh', x: 68, y: 34 },
  { id: 'pl-60', name: 'Ankar / Rajoa (Dadyal)', nameUr: 'انکر ڈڈیال', town: 'Dadyal', city: 'Mirpur', area: 'Ankar', x: 24, y: 38 },
  { id: 'pl-61', name: 'Chakswari Main Bazaar', nameUr: 'چکسواری بازار', town: 'Chakswari', city: 'Mirpur', area: 'Chakswari', x: 48, y: 50 },
  { id: 'pl-62', name: 'Chakswari Bus Stop', nameUr: 'چکسواری بس اسٹاپ', town: 'Chakswari', city: 'Mirpur', area: 'Chakswari Adda', x: 34, y: 62 },
  { id: 'pl-63', name: 'Islamgarh Main Chowk', nameUr: 'اسلام گڑھ چوک', town: 'Chakswari', city: 'Mirpur', area: 'Islamgarh', x: 70, y: 60 },
  { id: 'pl-64', name: 'Pul Manda Village', nameUr: 'پل منڈہ', town: 'Chakswari', city: 'Mirpur', area: 'Pul Manda', x: 64, y: 32 },
  { id: 'pl-65', name: 'Bhimber Main Bazaar', nameUr: 'بھمبر مین بازار', town: 'Bhimber', city: 'Mirpur', area: 'Bhimber City', x: 48, y: 50 },
  { id: 'pl-66', name: 'Bhimber Bus Stand', nameUr: 'بھمبر بس اسٹینڈ', town: 'Bhimber', city: 'Mirpur', area: 'Bhimber Adda', x: 36, y: 62 },
  { id: 'pl-67', name: 'Barnala Bazaar', nameUr: 'برنالہ بازار', town: 'Bhimber', city: 'Mirpur', area: 'Barnala', x: 22, y: 74 },
  { id: 'pl-68', name: 'Samahni Main Bazaar', nameUr: 'سماہنی بازار', town: 'Bhimber', city: 'Mirpur', area: 'Samahni', x: 72, y: 34 },
  { id: 'pl-69', name: 'Baghsar Fort (Samahni)', nameUr: 'باغسر قلعہ', town: 'Bhimber', city: 'Mirpur', area: 'Baghsar', x: 82, y: 24 },
  { id: 'pl-70', name: 'Jandi Chontra', nameUr: 'جنڈی چونترہ', town: 'Bhimber', city: 'Mirpur', area: 'Jandi Chontra', x: 60, y: 72 },

  // Kotli District (Kotli, Sehnsa, Charhoi, Khui Ratta, Nakyal)
  { id: 'pl-16', name: 'Kotli Bus Stand', nameUr: 'کوٹلی بس اسٹینڈ', town: 'Kotli', city: 'Kotli', area: 'Main Stand', x: 46, y: 52 },
  { id: 'pl-17', name: 'Shaheed Chowk Kotli', nameUr: 'شہید چوک کوٹلی', town: 'Kotli', city: 'Kotli', area: 'City Center', x: 54, y: 44 },
  { id: 'pl-18', name: 'Gulpur Bazaar', nameUr: 'گلپور بازار', town: 'Kotli', city: 'Kotli', area: 'Gulpur', x: 30, y: 66 },
  { id: 'pl-19', name: 'Khui Ratta Chowk', nameUr: 'کھوئی رٹہ چوک', town: 'Khui Ratta', city: 'Kotli', area: 'Khui Ratta', x: 50, y: 50 },
  { id: 'pl-71', name: 'Khui Ratta Bus Stand', nameUr: 'کھوئی رٹہ بس اسٹینڈ', town: 'Khui Ratta', city: 'Kotli', area: 'Khui Ratta', x: 36, y: 62 },
  { id: 'pl-72', name: 'Danna Village (Khui Ratta)', nameUr: 'دنا کھوئی رٹہ', town: 'Khui Ratta', city: 'Kotli', area: 'Danna', x: 72, y: 38 },
  { id: 'pl-73', name: 'Sehnsa Main Bazaar', nameUr: 'سہنسہ مین بازار', town: 'Sehnsa', city: 'Kotli', area: 'Sehnsa Center', x: 48, y: 50 },
  { id: 'pl-74', name: 'Sehnsa Bus Stand', nameUr: 'سہنسہ بس اسٹینڈ', town: 'Sehnsa', city: 'Kotli', area: 'Sehnsa Adda', x: 36, y: 62 },
  { id: 'pl-75', name: 'Hollar Bridge (Sehnsa)', nameUr: 'ہولر پل سہنسہ', town: 'Sehnsa', city: 'Kotli', area: 'Hollar', x: 20, y: 74 },
  { id: 'pl-76', name: 'Charhoi Main Bazaar', nameUr: 'چڑھوئی بازار', town: 'Kotli', city: 'Kotli', area: 'Charhoi', x: 64, y: 74 },
  { id: 'pl-77', name: 'Fatehpur Thakiala (Nakyal)', nameUr: 'فتح پور تھکیالہ نکیال', town: 'Nakyal', city: 'Kotli', area: 'Nakyal Bazaar', x: 50, y: 48 },
  { id: 'pl-78', name: 'Nakyal Bus Stand', nameUr: 'نکیال بس اسٹینڈ', town: 'Nakyal', city: 'Kotli', area: 'Nakyal', x: 34, y: 60 },
  { id: 'pl-79', name: 'Sarsawa Village', nameUr: 'سرساوہ', town: 'Kotli', city: 'Kotli', area: 'Sarsawa', x: 70, y: 30 },
  { id: 'pl-80', name: 'Khad Gujran', nameUr: 'کھڈ گجراں', town: 'Kotli', city: 'Kotli', area: 'Khad Gujran', x: 24, y: 42 },
  { id: 'pl-81', name: 'Tatta Pani Bridge (Kotli Side)', nameUr: 'تتہ پانی پل کوٹلی', town: 'Kotli', city: 'Kotli', area: 'Tatta Pani Road', x: 78, y: 24 },

  // Bagh & Haveli Districts (Bagh, Dhirkot, Sudhan Gali, Forward Kahuta)
  { id: 'pl-20', name: 'Bagh Main Bazaar', nameUr: 'باغ مین بازار', town: 'Bagh', city: 'Bagh', area: 'City Center', x: 48, y: 50 },
  { id: 'pl-21', name: 'Dhirkot Bus Stop', nameUr: 'دھیرکوٹ اڈہ', town: 'Dhirkot', city: 'Bagh', area: 'Dhirkot', x: 48, y: 50 },
  { id: 'pl-22', name: 'Sudhan Gali Road', nameUr: 'سدھن گلی روڈ', town: 'Bagh', city: 'Bagh', area: 'Sudhan Gali', x: 74, y: 30 },
  { id: 'pl-82', name: 'Bagh Bus Stand (Chattar No. 2)', nameUr: 'باغ بس اسٹینڈ چتر نمبر 2', town: 'Bagh', city: 'Bagh', area: 'Chattar No. 2', x: 36, y: 62 },
  { id: 'pl-83', name: 'Arja Bazaar (Bagh)', nameUr: 'ارجہ بازار', town: 'Bagh', city: 'Bagh', area: 'Arja', x: 24, y: 74 },
  { id: 'pl-84', name: 'Hari Ghel', nameUr: 'ہری گھل', town: 'Bagh', city: 'Bagh', area: 'Hari Ghel', x: 64, y: 68 },
  { id: 'pl-85', name: 'Birpani Bazaar', nameUr: 'بیرپانی', town: 'Bagh', city: 'Bagh', area: 'Birpani', x: 32, y: 34 },
  { id: 'pl-86', name: 'Ganga Choti Base', nameUr: 'گنگا چوٹی', town: 'Bagh', city: 'Bagh', area: 'Ganga Choti', x: 82, y: 20 },
  { id: 'pl-87', name: 'Dhirkot Main Bazaar', nameUr: 'دھیرکوٹ مین بازار', town: 'Dhirkot', city: 'Bagh', area: 'Dhirkot', x: 58, y: 40 },
  { id: 'pl-88', name: 'Mallot / Chamyati (Dhirkot)', nameUr: 'ملوٹ چمیاتی', town: 'Dhirkot', city: 'Bagh', area: 'Mallot', x: 28, y: 66 },
  { id: 'pl-89', name: 'Forward Kahuta (Haveli Bazaar)', nameUr: 'فارورڈ کہوٹہ حویلی', town: 'Forward Kahuta', city: 'Bagh', area: 'Haveli HQ', x: 48, y: 50 },
  { id: 'pl-90', name: 'Kailer Village (Haveli)', nameUr: 'کیلر حویلی', town: 'Forward Kahuta', city: 'Bagh', area: 'Kailer', x: 68, y: 34 },
  { id: 'pl-91', name: 'Lasdanna Top', nameUr: 'لسڈنہ', town: 'Forward Kahuta', city: 'Bagh', area: 'Lasdanna', x: 26, y: 38 },

  // Poonch & Sudhanoti (Rawalakot, HAJIRA, Abbaspur, Palandri)
  { id: 'pl-23', name: 'Rawalakot Main Bazaar', nameUr: 'راولاکوٹ بازار', town: 'Rawalakot', city: 'Rawalakot', area: 'Pearl Valley', x: 48, y: 52 },
  { id: 'pl-24', name: 'Banjosa Lake', nameUr: 'بنجوسہ جھیل', town: 'Rawalakot', city: 'Rawalakot', area: 'Banjosa', x: 74, y: 70 },
  { id: 'pl-25', name: 'Poonch University (Shamsabad)', nameUr: 'پونچھ یونیورسٹی', town: 'Rawalakot', city: 'Rawalakot', area: 'Shamsabad', x: 32, y: 40 },
  { id: 'pl-92', name: 'Khaigala Bazaar', nameUr: 'کھائی گلہ بازار', town: 'Rawalakot', city: 'Rawalakot', area: 'Khaigala', x: 68, y: 42 },
  { id: 'pl-93', name: 'Toli Pir Road', nameUr: 'ٹولی پیر', town: 'Rawalakot', city: 'Rawalakot', area: 'Toli Pir', x: 82, y: 24 },
  { id: 'pl-94', name: 'Thorar Main Bazaar', nameUr: 'تھوراڑ بازار', town: 'Rawalakot', city: 'Rawalakot', area: 'Thorar', x: 22, y: 68 },
  { id: 'pl-95', name: 'Paniola Stop', nameUr: 'پانیولہ', town: 'Rawalakot', city: 'Rawalakot', area: 'Paniola', x: 36, y: 24 },
  { id: 'pl-96', name: 'Hussain Kot', nameUr: 'حسین کوٹ', town: 'Rawalakot', city: 'Rawalakot', area: 'Hussain Kot', x: 60, y: 26 },
  { id: 'pl-97', name: 'Abbaspur Main Bazaar', nameUr: 'عباس پور مین بازار', town: 'Abbaspur', city: 'Rawalakot', area: 'Abbaspur', x: 50, y: 50, lat: 33.814, lng: 73.978 },
  { id: 'pl-98', name: 'Abbaspur Bus Stand', nameUr: 'عباس پور بس اسٹینڈ', town: 'Abbaspur', city: 'Rawalakot', area: 'Abbaspur Adda', x: 36, y: 62, lat: 33.8132, lng: 73.9762 },
  { id: 'pl-99', name: 'Chaffar Village (Abbaspur Road)', nameUr: 'چفر عباس پور روڈ', town: 'Abbaspur', city: 'Rawalakot', area: 'Chaffar', x: 70, y: 36, lat: 33.808, lng: 73.966 },

  // HAJIRA (All famous stops & surrounding villages)
  { id: 'pl-100', name: 'Hajira Main Bazaar', nameUr: 'ہجیرہ مین بازار', town: 'Hajira', city: 'Rawalakot', area: 'Hajira Center', x: 48, y: 50, lat: 33.772, lng: 73.896 },
  { id: 'pl-101', name: 'Hajira Bus Stand (Main Adda)', nameUr: 'ہجیرہ بس اسٹینڈ', town: 'Hajira', city: 'Rawalakot', area: 'Hajira Adda', x: 38, y: 56, lat: 33.7712, lng: 73.8942 },
  { id: 'pl-102', name: 'THQ Hospital Hajira', nameUr: 'ٹی ایچ کیو ہسپتال ہجیرہ', town: 'Hajira', city: 'Rawalakot', area: 'Hospital Road', x: 56, y: 40, lat: 33.7745, lng: 73.8975 },
  { id: 'pl-103', name: 'Hajira Degree College', nameUr: 'ڈگری کالج ہجیرہ', town: 'Hajira', city: 'Rawalakot', area: 'College Stop', x: 64, y: 48, lat: 33.776, lng: 73.899 },
  { id: 'pl-104', name: 'Mandhole Bazaar (Hajira)', nameUr: 'منڈھول ہجیرہ', town: 'Hajira', city: 'Rawalakot', area: 'Mandhole', x: 24, y: 68 },
  { id: 'pl-105', name: 'Madarpur Stop (Hajira)', nameUr: 'مدارپور ہجیرہ', town: 'Hajira', city: 'Rawalakot', area: 'Madarpur', x: 76, y: 62 },
  { id: 'pl-106', name: 'Sehra Bazaar (Hajira)', nameUr: 'سہرہ ہجیرہ', town: 'Hajira', city: 'Rawalakot', area: 'Sehra', x: 34, y: 78 },
  { id: 'pl-107', name: 'Tatta Pani Hot Springs (Hajira Road)', nameUr: 'تتہ پانی ہجیرہ روڈ', town: 'Hajira', city: 'Rawalakot', area: 'Tatta Pani', x: 18, y: 84 },
  { id: 'pl-108', name: 'Devigali Stop (Hajira)', nameUr: 'دیوی گلی ہجیرہ', town: 'Hajira', city: 'Rawalakot', area: 'Devigali', x: 74, y: 28 },
  { id: 'pl-109', name: 'Chak Dhamni (Hajira)', nameUr: 'چک دھمنی', town: 'Hajira', city: 'Rawalakot', area: 'Chak Dhamni', x: 28, y: 34 },
  { id: 'pl-110', name: 'Seri Bhaikh Village (Hajira)', nameUr: 'سیری بھیکھ', town: 'Hajira', city: 'Rawalakot', area: 'Seri Bhaikh', x: 66, y: 74 },
  { id: 'pl-111', name: 'Ghamir Stop (Hajira)', nameUr: 'گھمیر ہجیرہ', town: 'Hajira', city: 'Rawalakot', area: 'Ghamir', x: 44, y: 24 },
  { id: 'pl-112', name: 'Pothi Bala (Hajira–Abbaspur Rd)', nameUr: 'پوتھی بالا ہجیرہ', town: 'Hajira', city: 'Rawalakot', area: 'Pothi Bala', x: 82, y: 42, lat: 33.779, lng: 73.911 },

  // Hajira to Abbaspur Highway Intermediate Stops (Beri Gali, Tanda Bazar, Danna, Taroti, etc.)
  { id: 'pl-189', name: 'Tanda Bazar (Hajira–Abbaspur Rd)', nameUr: 'ٹنڈا بازار ہجیرہ عباس پور روڈ', town: 'Hajira', city: 'Rawalakot', area: 'Tanda Bazar', x: 78, y: 32, lat: 33.795, lng: 73.941 },
  { id: 'pl-190', name: 'Beri Gali (Hajira–Abbaspur Rd)', nameUr: 'بیری گلی ہجیرہ روڈ', town: 'Hajira', city: 'Rawalakot', area: 'Beri Gali', x: 74, y: 36, lat: 33.785, lng: 73.923 },
  { id: 'pl-191', name: 'Danna Stop (Hajira–Abbaspur Rd)', nameUr: 'دنا اسٹاپ ہجیرہ عباس پور روڈ', town: 'Hajira', city: 'Rawalakot', area: 'Danna', x: 76, y: 34, lat: 33.790, lng: 73.932 },
  { id: 'pl-192', name: 'Taroti Stop (Hajira–Abbaspur Rd)', nameUr: 'تروتی اسٹاپ عباس پور روڈ', town: 'Abbaspur', city: 'Rawalakot', area: 'Taroti', x: 26, y: 66, lat: 33.801, lng: 73.953 },
  { id: 'pl-193', name: 'Kakrol Stop (Abbaspur Road)', nameUr: 'ککرول اسٹاپ عباس پور روڈ', town: 'Abbaspur', city: 'Rawalakot', area: 'Kakrol', x: 30, y: 62, lat: 33.8035, lng: 73.957 },
  { id: 'pl-194', name: 'Pakhnar / Sarial Stop (Hajira–Abbaspur Rd)', nameUr: 'پکھنار / سریل اسٹاپ', town: 'Hajira', city: 'Rawalakot', area: 'Pakhnar', x: 79, y: 31, lat: 33.7975, lng: 73.946 },
  { id: 'pl-195', name: 'Battal / Bandi Stop (Hajira–Abbaspur Rd)', nameUr: 'بٹل / بانڈی اسٹاپ', town: 'Hajira', city: 'Rawalakot', area: 'Bandi', x: 72, y: 39, lat: 33.782, lng: 73.917 },
  { id: 'pl-196', name: 'Chattar / Naka Stop (Abbaspur)', nameUr: 'چتر / ناکہ عباس پور', town: 'Abbaspur', city: 'Rawalakot', area: 'Naka Abbaspur', x: 38, y: 58, lat: 33.8112, lng: 73.972 },
  { id: 'pl-197', name: 'Tanda Medical & General Store', nameUr: 'ٹنڈا میڈیکل اینڈ جنرل اسٹور', town: 'Hajira', city: 'Rawalakot', area: 'Tanda Bazar', category: 'hospital', x: 78, y: 32, lat: 33.7954, lng: 73.9416 },
  { id: 'pl-198', name: 'Govt High School Tanda Bazar', nameUr: 'گورنمنٹ ہائی اسکول ٹنڈا بازار', town: 'Hajira', city: 'Rawalakot', area: 'Tanda Bazar', category: 'school', x: 77, y: 31, lat: 33.7945, lng: 73.9402 },
  { id: 'pl-199', name: 'Beri Gali General Store & Stop', nameUr: 'بیری گلی جنرل اسٹور', town: 'Hajira', city: 'Rawalakot', area: 'Beri Gali', category: 'store', x: 74, y: 36, lat: 33.7855, lng: 73.9238 },

  // Sudhanoti (Palandri, Trarkhel, Baloch, Mang)
  { id: 'pl-113', name: 'Palandri Main Bazaar', nameUr: 'پلندری مین بازار', town: 'Palandri', city: 'Rawalakot', area: 'Palandri Center', x: 48, y: 50 },
  { id: 'pl-114', name: 'Palandri Bus Stand', nameUr: 'پلندری بس اسٹینڈ', town: 'Palandri', city: 'Rawalakot', area: 'Palandri Adda', x: 38, y: 60 },
  { id: 'pl-115', name: 'Trarkhel Bazaar', nameUr: 'تراڑ کھل بازار', town: 'Palandri', city: 'Rawalakot', area: 'Trarkhel', x: 68, y: 36 },
  { id: 'pl-116', name: 'Baloch Bazaar', nameUr: 'بلوچ بازار', town: 'Palandri', city: 'Rawalakot', area: 'Baloch', x: 76, y: 64 },
  { id: 'pl-117', name: 'Mang Village (Sudhanoti)', nameUr: 'منگ سدھنوتی', town: 'Palandri', city: 'Rawalakot', area: 'Mang', x: 26, y: 36 },
  { id: 'pl-118', name: 'Azad Pattan Bridge', nameUr: 'آزاد پتن پل', town: 'Palandri', city: 'Rawalakot', area: 'Azad Pattan', x: 16, y: 76 },

  // Schools, Colleges, Hospitals, Medical Stores, Hotels & General Stores across AJK
  // Muzaffarabad
  { id: 'pl-119', name: 'Pearl Continental (PC) Hotel Muzaffarabad', nameUr: 'پرل کانٹینینٹل ہوٹل مظفرآباد', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'PC Hill', category: 'hotel', x: 76, y: 30 },
  { id: 'pl-120', name: 'Neelum View Hotel & Restaurant', nameUr: 'نیلم ویو ہوٹل', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Neelum Road', category: 'hotel', x: 46, y: 34 },
  { id: 'pl-121', name: 'Sangam Hotel Domel', nameUr: 'سنگم ہوٹل دومیل', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Domel', category: 'hotel', x: 40, y: 58 },
  { id: 'pl-122', name: 'Govt Boys Degree College Muzaffarabad', nameUr: 'گورنمنٹ ڈگری کالج مظفرآباد', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Jalalabad', category: 'school', x: 42, y: 42 },
  { id: 'pl-123', name: 'Beaconhouse School System Muzaffarabad', nameUr: 'بیکن ہاؤس اسکول مظفرآباد', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Upper Chattar', category: 'school', x: 24, y: 63 },
  { id: 'pl-124', name: 'AIMS Hospital (Abbas Institute)', nameUr: 'ایمز ہسپتال مظفرآباد', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Ambore', category: 'hospital', x: 22, y: 54 },
  { id: 'pl-125', name: 'Shifa Medical Store CMH Road', nameUr: 'شفا میڈیکل اسٹور', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'CMH Road', category: 'hospital', x: 58, y: 39 },
  { id: 'pl-126', name: 'Al-Khidmat Pharmacy Upper Adda', nameUr: 'الخدمت فارمیسی اپر اڈہ', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Upper Adda', category: 'hospital', x: 52, y: 45 },
  { id: 'pl-127', name: 'Madina General Store & Cash Carry', nameUr: 'مدینہ جنرل اسٹور لوئر پلیٹ', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Lower Plate', category: 'store', x: 45, y: 52 },
  { id: 'pl-128', name: 'Kashmir Cash & Carry Chattar', nameUr: 'کشمیر کیش اینڈ کیری چتر', town: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Chattar', category: 'store', x: 31, y: 71 },

  // Hajira (Schools, Colleges, Medical Stores, Hotels, General Stores)
  { id: 'pl-129', name: 'Govt Girls Degree College Hajira', nameUr: 'گورنمنٹ گرلز کالج ہجیرہ', town: 'Hajira', city: 'Rawalakot', area: 'College Road', category: 'school', x: 60, y: 54 },
  { id: 'pl-130', name: 'Pearl Public School & College Hajira', nameUr: 'پرل پبلک اسکول ہجیرہ', town: 'Hajira', city: 'Rawalakot', area: 'Hajira Town', category: 'school', x: 42, y: 42 },
  { id: 'pl-131', name: 'Kashmir Medical Store Hajira Bazaar', nameUr: 'کشمیر میڈیکل اسٹور ہجیرہ', town: 'Hajira', city: 'Rawalakot', area: 'Main Bazaar', category: 'hospital', x: 50, y: 46 },
  { id: 'pl-132', name: 'Al-Shifa Pharmacy THQ Road Hajira', nameUr: 'الشفا فارمیسی ہجیرہ', town: 'Hajira', city: 'Rawalakot', area: 'Hospital Road', category: 'hospital', x: 54, y: 36 },
  { id: 'pl-133', name: 'Poonch View Hotel & Restaurant Hajira', nameUr: 'پونچھ ویو ہوٹل ہجیرہ', town: 'Hajira', city: 'Rawalakot', area: 'Adda Road', category: 'hotel', x: 33, y: 50 },
  { id: 'pl-134', name: 'Hajira Green Hotel & Guest House', nameUr: 'ہجیرہ گرین ہوٹل', town: 'Hajira', city: 'Rawalakot', area: 'Bypass Hajira', category: 'hotel', x: 68, y: 38 },
  { id: 'pl-135', name: 'Sardar General Store Hajira', nameUr: 'سردار جنرل اسٹور ہجیرہ', town: 'Hajira', city: 'Rawalakot', area: 'Main Bazaar', category: 'store', x: 44, y: 58 },
  { id: 'pl-136', name: 'Chaudhry Cash & Carry General Store', nameUr: 'چوہدری کیش اینڈ کیری ہجیرہ', town: 'Hajira', city: 'Rawalakot', area: 'Mandhole Road', category: 'store', x: 30, y: 64 },

  // Rawalakot
  { id: 'pl-137', name: 'Pearl Valley Hotel Rawalakot', nameUr: 'پرل ویلی ہوٹل راولاکوٹ', town: 'Rawalakot', city: 'Rawalakot', area: 'Pearl Valley', category: 'hotel', x: 54, y: 48 },
  { id: 'pl-138', name: 'Al-Hamra Hotel Rawalakot', nameUr: 'الحمرا ہوٹل راولاکوٹ', town: 'Rawalakot', city: 'Rawalakot', area: 'Main Bazaar', category: 'hotel', x: 42, y: 56 },
  { id: 'pl-139', name: 'CMH Hospital Rawalakot', nameUr: 'سی ایم ایچ ہسپتال راولاکوٹ', town: 'Rawalakot', city: 'Rawalakot', area: 'CMH Road', category: 'hospital', x: 40, y: 44 },
  { id: 'pl-140', name: 'Poonch Medical Store Rawalakot', nameUr: 'پونچھ میڈیکل اسٹور راولاکوٹ', town: 'Rawalakot', city: 'Rawalakot', area: 'Hospital Chowk', category: 'hospital', x: 46, y: 49 },
  { id: 'pl-141', name: 'Govt Post Graduate College Rawalakot', nameUr: 'پوسٹ گریجویٹ کالج راولاکوٹ', town: 'Rawalakot', city: 'Rawalakot', area: 'College Road', category: 'school', x: 28, y: 50 },
  { id: 'pl-142', name: 'Garrison Science College Rawalakot', nameUr: 'گیریژن کالج راولاکوٹ', town: 'Rawalakot', city: 'Rawalakot', area: 'Shamsabad', category: 'school', x: 36, y: 34 },
  { id: 'pl-143', name: 'City Mart General Store Rawalakot', nameUr: 'سٹی مارٹ جنرل اسٹور راولاکوٹ', town: 'Rawalakot', city: 'Rawalakot', area: 'Main Bazaar', category: 'store', x: 56, y: 58 },

  // Mirpur, Dadyal & Bhimber
  { id: 'pl-144', name: 'Jabbar Hotel & Restaurant Mirpur', nameUr: 'جبار ہوٹل میرپور', town: 'Mirpur', city: 'Mirpur', area: 'Allama Iqbal Rd', category: 'hotel', x: 62, y: 52 },
  { id: 'pl-145', name: 'Grand Regency Hotel Mirpur', nameUr: 'گرینڈ ریجنسی ہوٹل میرپور', town: 'Mirpur', city: 'Mirpur', area: 'Sector F-1', category: 'hotel', x: 40, y: 34 },
  { id: 'pl-146', name: 'DHQ Hospital Mirpur', nameUr: 'ڈی ایچ کیو ہسپتال میرپور', town: 'Mirpur', city: 'Mirpur', area: 'Hospital Road', category: 'hospital', x: 46, y: 56 },
  { id: 'pl-147', name: 'Shifa Pharmacy Chowk Shaheedan', nameUr: 'شفا فارمیسی چوک شہیداں', town: 'Mirpur', city: 'Mirpur', area: 'City Center', category: 'hospital', x: 52, y: 53 },
  { id: 'pl-148', name: 'Govt Boys Degree College Mirpur', nameUr: 'گورنمنٹ ڈگری کالج میرپور', town: 'Mirpur', city: 'Mirpur', area: 'Sector F-2', category: 'school', x: 68, y: 42 },
  { id: 'pl-149', name: 'Al-Fatah General Store & Mart Mirpur', nameUr: 'الفتح جنرل اسٹور میرپور', town: 'Mirpur', city: 'Mirpur', area: 'Sector F-1', category: 'store', x: 48, y: 41 },
  { id: 'pl-150', name: 'THQ Hospital Dadyal', nameUr: 'ٹی ایچ کیو ہسپتال ڈڈیال', town: 'Dadyal', city: 'Mirpur', area: 'Hospital Road', category: 'hospital', x: 56, y: 44 },
  { id: 'pl-151', name: 'Bismillah Medical Store Dadyal', nameUr: 'بسم اللہ میڈیکل اسٹور ڈڈیال', town: 'Dadyal', city: 'Mirpur', area: 'Main Bazaar', category: 'hospital', x: 44, y: 54 },
  { id: 'pl-152', name: 'Govt Degree College Dadyal', nameUr: 'گورنمنٹ کالج ڈڈیال', town: 'Dadyal', city: 'Mirpur', area: 'College Road', category: 'school', x: 62, y: 58 },
  { id: 'pl-153', name: 'London Cash & Carry General Store Dadyal', nameUr: 'لندن جنرل اسٹور ڈڈیال', town: 'Dadyal', city: 'Mirpur', area: 'Dadyal Center', category: 'store', x: 42, y: 44 },
  { id: 'pl-154', name: 'DHQ Hospital Bhimber', nameUr: 'ڈی ایچ کیو ہسپتال بھمبر', town: 'Bhimber', city: 'Mirpur', area: 'Bhimber Road', category: 'hospital', x: 56, y: 46 },
  { id: 'pl-155', name: 'City Medical Store & Pharmacy Bhimber', nameUr: 'سٹی میڈیکل اسٹور بھمبر', town: 'Bhimber', city: 'Mirpur', area: 'Main Bazaar', category: 'hospital', x: 44, y: 54 },
  { id: 'pl-156', name: 'Govt Degree College Bhimber', nameUr: 'گورنمنٹ کالج بھمبر', town: 'Bhimber', city: 'Mirpur', area: 'College Stop', category: 'school', x: 64, y: 58 },
  { id: 'pl-157', name: 'Al-Madina General Store Bhimber', nameUr: 'المدینہ جنرل اسٹور بھمبر', town: 'Bhimber', city: 'Mirpur', area: 'Bhimber Adda', category: 'store', x: 38, y: 56 },

  // Kotli, Sehnsa & Khui Ratta
  { id: 'pl-158', name: 'DHQ Hospital Kotli', nameUr: 'ڈی ایچ کیو ہسپتال کوٹلی', town: 'Kotli', city: 'Kotli', area: 'Hospital Road', category: 'hospital', x: 62, y: 50 },
  { id: 'pl-159', name: 'Shaheed Chowk Medical Store Kotli', nameUr: 'شہید چوک میڈیکل اسٹور کوٹلی', town: 'Kotli', city: 'Kotli', area: 'Shaheed Chowk', category: 'hospital', x: 52, y: 48 },
  { id: 'pl-160', name: 'Govt Post Graduate College Kotli', nameUr: 'پوسٹ گریجویٹ کالج کوٹلی', town: 'Kotli', city: 'Kotli', area: 'College Road', category: 'school', x: 38, y: 40 },
  { id: 'pl-161', name: 'Valley View Hotel Kotli', nameUr: 'ویلی ویو ہوٹل کوٹلی', town: 'Kotli', city: 'Kotli', area: 'Kotli Bypass', category: 'hotel', x: 68, y: 42 },
  { id: 'pl-162', name: 'Super General Store Kotli', nameUr: 'سپر جنرل اسٹور کوٹلی', town: 'Kotli', city: 'Kotli', area: 'Main Stand', category: 'store', x: 42, y: 56 },
  { id: 'pl-163', name: 'THQ Hospital Sehnsa', nameUr: 'ٹی ایچ کیو ہسپتال سہنسہ', town: 'Sehnsa', city: 'Kotli', area: 'Hospital Road', category: 'hospital', x: 58, y: 44 },
  { id: 'pl-164', name: 'Al-Noor Medical Store Sehnsa', nameUr: 'النور میڈیکل اسٹور سہنسہ', town: 'Sehnsa', city: 'Kotli', area: 'Main Bazaar', category: 'hospital', x: 46, y: 55 },
  { id: 'pl-165', name: 'Govt Degree College Sehnsa', nameUr: 'گورنمنٹ ڈگری کالج سہنسہ', town: 'Sehnsa', city: 'Kotli', area: 'College Road', category: 'school', x: 66, y: 56 },
  { id: 'pl-166', name: 'Al-Razzaq Pharmacy Khui Ratta', nameUr: 'الرزاق فارمیسی کھوئی رٹہ', town: 'Khui Ratta', city: 'Kotli', area: 'Khui Ratta', category: 'hospital', x: 44, y: 54 },
  { id: 'pl-167', name: 'Khui Ratta Model Public College', nameUr: 'کھوئی رٹہ ماڈل کالج', town: 'Khui Ratta', city: 'Kotli', area: 'College Chowk', category: 'school', x: 60, y: 44 },

  // Bagh & Dhirkot
  { id: 'pl-168', name: 'DHQ Hospital Bagh', nameUr: 'ڈی ایچ کیو ہسپتال باغ', town: 'Bagh', city: 'Bagh', area: 'Hospital Road', category: 'hospital', x: 58, y: 44 },
  { id: 'pl-169', name: 'Al-Shifa Medical Store Bagh', nameUr: 'الشفا میڈیکل اسٹور باغ', town: 'Bagh', city: 'Bagh', area: 'Main Bazaar', category: 'hospital', x: 46, y: 54 },
  { id: 'pl-170', name: 'Govt Boys Degree College Bagh', nameUr: 'گورنمنٹ ڈگری کالج باغ', town: 'Bagh', city: 'Bagh', area: 'College Road', category: 'school', x: 40, y: 40 },
  { id: 'pl-171', name: 'Bagh Continental Hotel', nameUr: 'باغ کانٹینینٹل ہوٹل', town: 'Bagh', city: 'Bagh', area: 'Bypass Road', category: 'hotel', x: 68, y: 52 },
  { id: 'pl-172', name: 'Subhan General Store Bagh', nameUr: 'سبحان جنرل اسٹور باغ', town: 'Bagh', city: 'Bagh', area: 'Chattar No. 2', category: 'store', x: 34, y: 56 },
  { id: 'pl-173', name: 'Dhirkot Pine View Hotel', nameUr: 'دھیرکوٹ پائن ویو ہوٹل', town: 'Dhirkot', city: 'Bagh', area: 'Dhirkot Top', category: 'hotel', x: 66, y: 32 },
  { id: 'pl-174', name: 'THQ Hospital & Medical Store Dhirkot', nameUr: 'ٹی ایچ کیو ہسپتال دھیرکوٹ', town: 'Dhirkot', city: 'Bagh', area: 'Dhirkot', category: 'hospital', x: 40, y: 56 },
  { id: 'pl-175', name: 'Govt Degree College Dhirkot', nameUr: 'گورنمنٹ کالج دھیرکوٹ', town: 'Dhirkot', city: 'Bagh', area: 'College Road', category: 'school', x: 52, y: 62 },

  // Athmuqam, Sharda, Hattian Bala, Palandri, Abbaspur
  { id: 'pl-176', name: 'DHQ Hospital Athmuqam', nameUr: 'ڈی ایچ کیو ہسپتال آٹھمقام', town: 'Athmuqam', city: 'Muzaffarabad', area: 'Neelum HQ', category: 'hospital', x: 56, y: 46 },
  { id: 'pl-177', name: 'Govt Degree College Athmuqam', nameUr: 'گورنمنٹ کالج آٹھمقام', town: 'Athmuqam', city: 'Muzaffarabad', area: 'Athmuqam', category: 'school', x: 44, y: 42 },
  { id: 'pl-178', name: 'Neelum Breeze Hotel Keran', nameUr: 'نیلم بریز ہوٹل کیرن', town: 'Athmuqam', city: 'Muzaffarabad', area: 'Keran', category: 'hotel', x: 68, y: 46 },
  { id: 'pl-179', name: 'Athmuqam Medical & General Store', nameUr: 'آٹھمقام میڈیکل اینڈ جنرل اسٹور', town: 'Athmuqam', city: 'Muzaffarabad', area: 'Main Bazaar', category: 'store', x: 46, y: 56 },
  { id: 'pl-180', name: 'Sharda Pearl Hotel & Resort', nameUr: 'شاردہ پرل ہوٹل', town: 'Sharda', city: 'Muzaffarabad', area: 'Sharda', category: 'hotel', x: 54, y: 44 },
  { id: 'pl-181', name: 'THQ Hospital Hattian Bala', nameUr: 'ٹی ایچ کیو ہسپتال ہٹیاں بالا', town: 'Hattian Bala', city: 'Muzaffarabad', area: 'Hattian HQ', category: 'hospital', x: 58, y: 48 },
  { id: 'pl-182', name: 'Govt College & Medical Store Hattian', nameUr: 'گورنمنٹ کالج ہٹیاں بالا', town: 'Hattian Bala', city: 'Muzaffarabad', area: 'Hattian', category: 'school', x: 42, y: 44 },
  { id: 'pl-183', name: 'Chinar Hotel Hattian Bala', nameUr: 'چنار ہوٹل ہٹیاں بالا', town: 'Hattian Bala', city: 'Muzaffarabad', area: 'Chinari Road', category: 'hotel', x: 62, y: 58 },
  { id: 'pl-184', name: 'DHQ Hospital & Medical Store Palandri', nameUr: 'ڈی ایچ کیو ہسپتال پلندری', town: 'Palandri', city: 'Rawalakot', area: 'Palandri', category: 'hospital', x: 56, y: 46 },
  { id: 'pl-185', name: 'Cadet College Palandri', nameUr: 'کیڈٹ کالج پلندری', town: 'Palandri', city: 'Rawalakot', area: 'College Hill', category: 'school', x: 60, y: 28 },
  { id: 'pl-186', name: 'Sudhanoti General Store Palandri', nameUr: 'سدھنوتی جنرل اسٹور پلندری', town: 'Palandri', city: 'Rawalakot', area: 'Main Bazaar', category: 'store', x: 44, y: 54 },
  { id: 'pl-187', name: 'THQ Hospital & Medical Store Abbaspur', nameUr: 'ٹی ایچ کیو ہسپتال عباس پور', town: 'Abbaspur', city: 'Rawalakot', area: 'Abbaspur', category: 'hospital', x: 58, y: 44 },
  { id: 'pl-188', name: 'Govt Degree College Abbaspur', nameUr: 'گورنمنٹ کالج عباس پور', town: 'Abbaspur', city: 'Rawalakot', area: 'College Road', category: 'school', x: 44, y: 40 },

  // Major Pakistan Intercity Hubs (Gateway AJK city preserves cloud schema compatibility)
  { id: 'pk-isb-1', name: 'Islamabad — Faizabad Bus Terminal', nameUr: 'اسلام آباد — فیض آباد اڈا', town: 'Islamabad', city: 'Rawalakot', area: 'Faizabad', category: 'stop', x: 8, y: 68, lat: 33.6639, lng: 73.0842 },
  { id: 'pk-isb-2', name: 'Islamabad — Blue Area / Zero Point', nameUr: 'اسلام آباد — بلیو ایریا / زیرو پوائنٹ', town: 'Islamabad', city: 'Rawalakot', area: 'Blue Area', category: 'stop', x: 8, y: 66, lat: 33.7077, lng: 73.0501 },
  { id: 'pk-isb-3', name: 'Islamabad International Airport (ISB)', nameUr: 'اسلام آباد انٹرنیشنل ایئرپورٹ', town: 'Islamabad', city: 'Rawalakot', area: 'Airport Road', category: 'stop', x: 5, y: 72, lat: 33.549, lng: 72.8286 },
  { id: 'pk-isb-4', name: 'Islamabad — PIMS Hospital (G-8)', nameUr: 'اسلام آباد — پمز ہسپتال (جی-8)', town: 'Islamabad', city: 'Rawalakot', area: 'G-8 Markaz', category: 'hospital', x: 7, y: 67, lat: 33.7024, lng: 73.0528 },
  { id: 'pk-rwp-1', name: 'Rawalpindi — Saddar Metro Station', nameUr: 'راولپنڈی — صدر میٹرو اسٹیشن', town: 'Rawalpindi', city: 'Rawalakot', area: 'Saddar', category: 'stop', x: 9, y: 75, lat: 33.5973, lng: 73.0518 },
  { id: 'pk-rwp-2', name: 'Rawalpindi — Pir Wadhai General Bus Stand', nameUr: 'راولپنڈی — پیر ودھائی بس اسٹینڈ', town: 'Rawalpindi', city: 'Muzaffarabad', area: 'Pir Wadhai', category: 'stop', x: 8, y: 73, lat: 33.6274, lng: 73.0338 },
  { id: 'pk-mur-1', name: 'Murree — Mall Road / GPO Chowk', nameUr: 'مری — مال روڈ / جی پی او چوک', town: 'Murree', city: 'Muzaffarabad', area: 'Mall Road', category: 'stop', x: 16, y: 57, lat: 33.907, lng: 73.3943 },
  { id: 'pk-abt-1', name: 'Abbottabad — Supply Bazaar / Mansehra Rd', nameUr: 'ایبٹ آباد — سپلائی بازار / مانسہرہ روڈ', town: 'Abbottabad', city: 'Muzaffarabad', area: 'Supply', category: 'stop', x: 10, y: 42, lat: 34.1688, lng: 73.2215 },
  { id: 'pk-lhr-1', name: 'Lahore — Thokar Niaz Baig Terminal', nameUr: 'لاہور — ٹھوکر نیاز بیگ', town: 'Lahore', city: 'Mirpur', area: 'Thokar', category: 'stop', x: 68, y: 99, lat: 31.4712, lng: 74.2421 },
  { id: 'pk-lhr-2', name: 'Lahore — Allama Iqbal Airport (LHE)', nameUr: 'لاہور — علامہ اقبال ایئرپورٹ', town: 'Lahore', city: 'Mirpur', area: 'Airport', category: 'stop', x: 70, y: 98, lat: 31.5216, lng: 74.4036 },
  { id: 'pk-jhl-1', name: 'Jhelum — GT Road Bus Stand', nameUr: 'جہلم — جی ٹی روڈ بس اسٹینڈ', town: 'Jhelum', city: 'Mirpur', area: 'GT Road', category: 'stop', x: 38, y: 97, lat: 32.9425, lng: 73.7257 },
  { id: 'pk-psh-1', name: 'Peshawar — Saddar / General Bus Stand', nameUr: 'پشاور — صدر / جنرل بس اسٹینڈ', town: 'Peshawar', city: 'Muzaffarabad', area: 'Saddar', category: 'stop', x: 2, y: 52, lat: 34.0151, lng: 71.5249 },
];

export const INITIAL_PRICING_SETTINGS: PricingSettings = {
  commissionPercent: 5,
  premiumCommissionPercent: 10,
  premiumThresholdPkr: 1000,
  onboardingZeroCommissionDays: 30,
  minWalletBalance: 0,
  minOfferPercentDelta: -30,
  maxOfferPercentDelta: 50,
  vehicles: {
    bike: {
      vehicleType: 'bike',
      label: 'Bike',
      labelUr: 'بائیک',
      baseFare: 60,
      perKmRate: 22,
      minimumFare: 80,
      enabled: true,
    },
    rickshaw: {
      vehicleType: 'rickshaw',
      label: 'Rickshaw',
      labelUr: 'رکشہ',
      baseFare: 100,
      perKmRate: 35,
      minimumFare: 130,
      enabled: true,
    },
    car: {
      vehicleType: 'car',
      label: 'Car',
      labelUr: 'کار',
      baseFare: 160,
      perKmRate: 52,
      minimumFare: 220,
      enabled: true,
    },
    ac_car: {
      vehicleType: 'ac_car',
      label: 'AC Car',
      labelUr: 'اے سی کار',
      baseFare: 220,
      perKmRate: 68,
      minimumFare: 300,
      enabled: true,
    },
  },
  serviceAreas: {
    Muzaffarabad: true,
    Mirpur: true,
    Kotli: true,
    Bagh: true,
    Rawalakot: true,
  },
};

const DRIVER_RAW: Array<{
  name: string;
  city: CityName;
  vehicleType: VehicleType;
  vehicleModel: string;
  plate: string;
  status: DriverApprovalStatus;
  online: boolean;
  rating: number;
  trips: number;
  wallet: number;
}> = [
  { name: 'Tariq Mahmood', city: 'Muzaffarabad', vehicleType: 'car', vehicleModel: 'Suzuki Alto VXR (White)', plate: 'MZD-4812', status: 'Approved', online: true, rating: 4.9, trips: 342, wallet: 4850 },
  { name: 'Bilal Abbasi', city: 'Muzaffarabad', vehicleType: 'ac_car', vehicleModel: 'Toyota Corolla GLi', plate: 'MZD-9034', status: 'Approved', online: true, rating: 4.8, trips: 289, wallet: 7200 },
  { name: 'Usman Rathore', city: 'Muzaffarabad', vehicleType: 'rickshaw', vehicleModel: 'Sazgar CNG Rickshaw', plate: 'MZD-1172', status: 'Approved', online: true, rating: 4.7, trips: 418, wallet: 2450 },
  { name: 'Kamran Kazmi', city: 'Muzaffarabad', vehicleType: 'bike', vehicleModel: 'Honda CD-70 Red', plate: 'MZD-6641', status: 'Approved', online: true, rating: 4.9, trips: 510, wallet: 1920 },
  { name: 'Raja Waqas Ahmed', city: 'Mirpur', vehicleType: 'ac_car', vehicleModel: 'Honda City 1.3 i-VTEC', plate: 'MRP-2291', status: 'Approved', online: true, rating: 4.8, trips: 265, wallet: 6150 },
  { name: 'Sardar Zubair Khan', city: 'Rawalakot', vehicleType: 'car', vehicleModel: 'Suzuki Cultus VXL', plate: 'RLK-3105', status: 'Approved', online: true, rating: 4.7, trips: 194, wallet: 3340 },
  { name: 'Hamza Mir', city: 'Muzaffarabad', vehicleType: 'car', vehicleModel: 'Suzuki WagonR VXL', plate: 'MZD-7780', status: 'Pending', online: false, rating: 5.0, trips: 0, wallet: 0 },
  { name: 'Yasir Kiyani', city: 'Kotli', vehicleType: 'rickshaw', vehicleModel: 'Qingqi 3-Wheeler', plate: 'KTL-704', status: 'Approved', online: true, rating: 4.6, trips: 230, wallet: 1750 },
  { name: 'Faisal Mughal', city: 'Muzaffarabad', vehicleType: 'bike', vehicleModel: 'Honda CG-125', plate: 'MZD-5519', status: 'Approved', online: true, rating: 4.8, trips: 380, wallet: 2890 },
  { name: 'Adeel Hussain Shah', city: 'Bagh', vehicleType: 'car', vehicleModel: 'Suzuki Mehran VX', plate: 'BGH-1028', status: 'Approved', online: true, rating: 4.5, trips: 162, wallet: 2100 },
  { name: 'Sajid Awan', city: 'Mirpur', vehicleType: 'car', vehicleModel: 'Suzuki Alto AGS', plate: 'MRP-8840', status: 'Pending', online: false, rating: 5.0, trips: 0, wallet: 0 },
  { name: 'Imran Qureshi', city: 'Muzaffarabad', vehicleType: 'ac_car', vehicleModel: 'Honda Civic Reborn', plate: 'MZD-3390', status: 'Approved', online: false, rating: 4.9, trips: 147, wallet: 85 },
  { name: 'Nadeem Dar', city: 'Kotli', vehicleType: 'car', vehicleModel: 'Toyota Passo', plate: 'KTL-4912', status: 'Approved', online: true, rating: 4.7, trips: 205, wallet: 3800 },
  { name: 'Zeeshan Chughtai', city: 'Muzaffarabad', vehicleType: 'rickshaw', vehicleModel: 'Rozgar Rickshaw', plate: 'MZD-2481', status: 'Suspended', online: false, rating: 3.9, trips: 88, wallet: -240 },
  { name: 'Atif Gillani', city: 'Mirpur', vehicleType: 'bike', vehicleModel: 'Yamaha YBR 125', plate: 'MRP-5120', status: 'Approved', online: true, rating: 4.8, trips: 311, wallet: 2240 },
  { name: 'Rashid Minhas', city: 'Bagh', vehicleType: 'ac_car', vehicleModel: 'Toyota Yaris ATIV', plate: 'BGH-6672', status: 'Pending', online: false, rating: 5.0, trips: 0, wallet: 0 },
  { name: 'Kashif Bukhari', city: 'Rawalakot', vehicleType: 'rickshaw', vehicleModel: 'Sazgar Deluxe', plate: 'RLK-9981', status: 'Approved', online: false, rating: 4.6, trips: 129, wallet: -45 },
  { name: 'Waseem Akram', city: 'Mirpur', vehicleType: 'ac_car', vehicleModel: 'Toyota Corolla Altis', plate: 'MRP-1044', status: 'Approved', online: true, rating: 4.9, trips: 412, wallet: 9200 },
  { name: 'Danish Javed', city: 'Kotli', vehicleType: 'bike', vehicleModel: 'Honda CD-70', plate: 'KTL-3302', status: 'Pending', online: false, rating: 5.0, trips: 0, wallet: 0 },
  { name: 'farhan Shaikh', city: 'Muzaffarabad', vehicleType: 'car', vehicleModel: 'Suzuki Swift DLX', plate: 'MZD-8192', status: 'Approved', online: true, rating: 4.7, trips: 175, wallet: 3120 },
  { name: 'Mubashir Butt', city: 'Mirpur', vehicleType: 'rickshaw', vehicleModel: 'Sazgar 4-Stroke', plate: 'MRP-7301', status: 'Suspended', online: false, rating: 3.8, trips: 74, wallet: -120 },
  { name: 'Salman Gardezi', city: 'Muzaffarabad', vehicleType: 'car', vehicleModel: 'Daihatsu Mira', plate: 'MZD-6120', status: 'Approved', online: false, rating: 4.8, trips: 221, wallet: -160 },
  { name: 'Asim Khawaja', city: 'Rawalakot', vehicleType: 'ac_car', vehicleModel: 'Honda BR-V', plate: 'RLK-4421', status: 'Approved', online: true, rating: 4.9, trips: 158, wallet: 6850 },
  { name: 'Haris Lone', city: 'Bagh', vehicleType: 'bike', vehicleModel: 'United US-70', plate: 'BGH-2214', status: 'Rejected', online: false, rating: 4.2, trips: 12, wallet: 0 },
  { name: 'Shoaib Malikzad', city: 'Kotli', vehicleType: 'ac_car', vehicleModel: 'Suzuki Ciaz', plate: 'KTL-9015', status: 'Approved', online: true, rating: 4.8, trips: 193, wallet: 5180 },
];

export const INITIAL_DRIVERS: Driver[] = DRIVER_RAW.map((d, idx) => ({
  id: `drv-${idx + 1}`,
  name: d.name.replace(/^f/, 'F'),
  phone: `0345-${String(5100000 + idx * 13721).slice(0, 7)}`,
  cnic: `82201-${String(1234567 + idx * 91345).slice(0, 7)}-${(idx % 9) + 1}`,
  city: d.city,
  vehicleType: d.vehicleType,
  vehicleModel: d.vehicleModel,
  plateNumber: d.plate,
  photo: DRIVER_AVATARS[idx % DRIVER_AVATARS.length],
  licenseDoc: `AJK-DL-${2020 + (idx % 5)}-${1040 + idx}`,
  vehicleDoc: `AJK-REG-${d.plate}`,
  status: d.status,
  rejectionReason: d.status === 'Rejected' ? 'Blurry vehicle registration document' : undefined,
  isOnline: d.online,
  rating: d.rating,
  totalTrips: d.trips,
  totalEarnings: d.trips * 360,
  walletBalance: d.wallet,
  x: 18 + ((idx * 19) % 68),
  y: 20 + ((idx * 23) % 62),
  joinedAt: new Date(Date.now() - (idx + 3) * 86400000 * 3).toISOString(),
}));

const PASSENGER_NAMES = [
  'Ayesha Farooq', 'Zainab Kazmi', 'Saadullah Khan', 'Hira Abbasi', 'Taimoor Rathore',
  'Mahnoor Gillani', 'Omar Dar', 'Sana Mir', 'Hamid Bukhari', 'Fatima Kiyani',
  'Ali Hamza', 'Nida Qureshi', 'Umair Mughal', 'Amina Chughtai', 'Awais Awan',
  'Bushra Shah', 'Fahad Gardezi', 'Iqra Khawaja', 'Junaid Lone', 'Kiran Butt',
  'Laiba Naqvi', 'Moiz Ahmed', 'Nimra Tariq', 'Osama Bashir', 'Palwasha Yusuf',
  'Qasim Raza', 'Rabia Sultan', 'Shehryar Baig', 'Tuba Manzoor', 'Usama Khalid',
  'Vaqas Latif', 'Warda Sajjad', 'Xafar Iqbal', 'Yasmin Noor', 'Zohaib Aslam',
  'Amna Shafiq', 'Babar Suleman', 'Emaan Zahid', 'Fawad Saleem', 'Hafsa Nadeem',
];

const CITIES_POOL: CityName[] = ['Muzaffarabad', 'Mirpur', 'Kotli', 'Bagh', 'Rawalakot'];

export const INITIAL_PASSENGERS: Passenger[] = PASSENGER_NAMES.map((name, idx) => {
  const city = CITIES_POOL[idx % CITIES_POOL.length];
  const cityPlaces = KASHMIR_PLACES.filter((p) => p.city === city);
  return {
    id: `psg-${idx + 1}`,
    name,
    phone: `0300-${String(6200000 + idx * 14983).slice(0, 7)}`,
    city,
    rating: Number((4.5 + ((idx * 7) % 5) * 0.1).toFixed(1)),
    totalRides: 4 + ((idx * 3) % 34),
    status: idx === 17 || idx === 31 ? 'Blocked' : 'Active',
    savedPlaces: [
      { label: 'Home', place: cityPlaces[0] || KASHMIR_PLACES[0] },
      { label: 'Work', place: cityPlaces[1] || KASHMIR_PLACES[1] },
    ],
    joinedAt: new Date(Date.now() - (idx + 5) * 86400000 * 2).toISOString(),
  };
});

export function computeSuggestedFare(
  distanceKm: number,
  vehicleType: VehicleType,
  pricing: PricingSettings = INITIAL_PRICING_SETTINGS
): number {
  const cfg = pricing.vehicles[vehicleType];
  const raw = cfg.baseFare + distanceKm * cfg.perKmRate;
  return Math.max(cfg.minimumFare, Math.round(raw / 10) * 10);
}

// Generate 80 realistic rides across the last 14 days
function generateSeedRides(): Ride[] {
  const rides: Ride[] = [];
  const approvedDrivers = INITIAL_DRIVERS.filter((d) => d.status === 'Approved');
  const vehicleTypes: VehicleType[] = ['bike', 'rickshaw', 'car', 'ac_car'];

  for (let i = 0; i < 80; i++) {
    const passenger = INITIAL_PASSENGERS[i % INITIAL_PASSENGERS.length];
    const cityPlaces = KASHMIR_PLACES.filter((p) => p.city === passenger.city);
    const pickup = cityPlaces[i % cityPlaces.length];
    const dropoff = cityPlaces[(i + 2) % cityPlaces.length];
    const vehicleType = vehicleTypes[i % vehicleTypes.length];
    const driver =
      approvedDrivers.find((d) => d.city === passenger.city && d.vehicleType === vehicleType) ||
      approvedDrivers[i % approvedDrivers.length];

    const distanceKm = calculateDistanceKm(pickup, dropoff);
    const suggestedFare = computeSuggestedFare(distanceKm, vehicleType);
    const fareDelta = ((i % 5) - 2) * 20;
    const offeredFare = Math.max(80, suggestedFare + fareDelta);
    const finalFare = offeredFare;
    const commissionAmount = Math.round(finalFare * 0.1);
    const driverPayout = finalFare - commissionAmount;

    // Distribute across last 14 days (with extra density today = day 0)
    const daysAgo = i < 12 ? 0 : Math.floor((i - 12) / 5.2) + 1;
    const hoursOffset = (8 + (i * 3) % 13);
    const createdDate = new Date();
    createdDate.setDate(createdDate.getDate() - daysAgo);
    createdDate.setHours(hoursOffset, (i * 11) % 60, 0, 0);
    if (createdDate.getTime() > Date.now()) {
      createdDate.setTime(Date.now() - (i + 1) * 1800000);
    }

    let status: Ride['status'] = 'completed';
    if (i === 0) status = 'in_progress';
    else if (i === 1) status = 'driver_arriving';
    else if (i % 11 === 0) status = 'cancelled';

    const createdAt = createdDate.toISOString();
    const completedAt =
      status === 'completed' ? new Date(createdDate.getTime() + 18 * 60000).toISOString() : undefined;

    rides.push({
      id: `KG-${1080 - i}`,
      passengerId: passenger.id,
      passengerName: passenger.name,
      passengerPhone: passenger.phone,
      passengerRating: passenger.rating,
      driverId: driver.id,
      driverName: driver.name,
      driverPhone: driver.phone,
      driverPhoto: driver.photo,
      driverRating: driver.rating,
      vehicleType,
      vehicleModel: driver.vehicleModel,
      plateNumber: driver.plateNumber,
      city: passenger.city,
      pickup,
      dropoff,
      distanceKm,
      suggestedFare,
      offeredFare,
      finalFare,
      commissionAmount: status === 'completed' ? commissionAmount : 0,
      driverPayout: status === 'completed' ? driverPayout : 0,
      payoutSettled: i % 3 !== 0,
      paymentMethod: 'cash',
      status,
      cancelReason: status === 'cancelled' ? 'Driver took too long to arrive' : undefined,
      cancelledBy: status === 'cancelled' ? 'passenger' : undefined,
      passengerRatingGiven: status === 'completed' ? (i % 4 === 0 ? 4 : 5) : undefined,
      passengerComment: status === 'completed' && i % 5 === 0 ? 'Smooth ride and polite driver.' : undefined,
      offers: [],
      chatMessages:
        status === 'in_progress'
          ? [
              {
                id: `msg-seed-${i}-1`,
                senderRole: 'driver',
                senderName: driver.name,
                text: 'Assalam-o-Alaikum, I am near the main chowk.',
                timestamp: createdAt,
              },
              {
                id: `msg-seed-${i}-2`,
                senderRole: 'passenger',
                senderName: passenger.name,
                text: 'Walaikum Assalam, standing outside gate 2.',
                timestamp: createdAt,
              },
            ]
          : [],
      timeline: [
        { label: 'Ride requested by passenger', timestamp: createdAt, actor: passenger.name },
        { label: `Offer accepted (${finalFare} PKR)`, timestamp: createdAt, actor: driver.name },
        ...(status === 'completed' && completedAt
          ? [{ label: 'Ride completed', timestamp: completedAt, actor: driver.name }]
          : []),
        ...(status === 'cancelled'
          ? [{ label: 'Ride cancelled', timestamp: createdAt, actor: passenger.name }]
          : []),
      ],
      createdAt,
      completedAt,
    });
  }
  return rides;
}

export const INITIAL_RIDES: Ride[] = generateSeedRides();

export const INITIAL_SOS_ALERTS: SOSAlert[] = [
  {
    id: 'SOS-201',
    rideId: 'KG-1064',
    triggeredBy: 'passenger',
    passengerName: 'Hira Abbasi',
    passengerPhone: '0300-6244949',
    driverName: 'Zeeshan Chughtai',
    driverPhone: '0345-5278373',
    city: 'Muzaffarabad',
    locationLabel: 'Near Naluchi Bridge, Muzaffarabad',
    x: 35,
    y: 60,
    status: 'Handled',
    notes: 'Called both parties; false alarm from pocket press. Verified safe.',
    handledBy: 'Super Admin',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    handledAt: new Date(Date.now() - 86000000).toISOString(),
  },
];

export const INITIAL_TICKETS: SupportTicket[] = [
  {
    id: 'TKT-301',
    senderRole: 'passenger',
    senderId: 'psg-2',
    senderName: 'Zainab Kazmi',
    senderPhone: '0300-6214983',
    rideId: 'KG-1071',
    subject: 'Overcharged on Kohala trip',
    message: 'Agreed fare was Rs. 450 but driver asked for Rs. 550 due to traffic.',
    status: 'Open',
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
  {
    id: 'TKT-302',
    senderRole: 'driver',
    senderId: 'drv-3',
    senderName: 'Usman Rathore',
    senderPhone: '0345-5127442',
    subject: 'Wallet settlement query',
    message: 'Please settle my weekly payout for rides completed in Muzaffarabad.',
    status: 'In Progress',
    adminReply: 'Accounts team is reviewing your ledger today.',
    createdAt: new Date(Date.now() - 3600000 * 18).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 6).toISOString(),
  },
];

export const INITIAL_PROMOS: PromoCode[] = [
  { id: 'prm-1', code: 'KASHMIR20', discountPercent: 20, maxDiscountPkr: 150, enabled: true, usageCount: 42 },
  { id: 'prm-2', code: 'MZD50', discountPercent: 15, maxDiscountPkr: 100, enabled: true, usageCount: 19 },
  { id: 'prm-3', code: 'EIDRIDE', discountPercent: 25, maxDiscountPkr: 200, enabled: false, usageCount: 84 },
];

export const INITIAL_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann-1',
    title: 'Zero Commission Friday in Muzaffarabad & Mirpur',
    message: 'Complete 5+ rides this Friday to qualify for reduced platform fees.',
    target: 'drivers',
    sentBy: 'Super Admin',
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
  },
  {
    id: 'ann-2',
    title: 'Use code KASHMIR20 for 20% off',
    message: 'Valid on Car and AC Car rides across all 5 AJK cities.',
    target: 'passengers',
    sentBy: 'Super Admin',
    createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
  },
];

export const INITIAL_ADMIN_USERS: AdminUser[] = [
  {
    id: 'adm-1',
    name: 'Kashif Farooq (Owner)',
    email: 'kashikhan01',
    role: 'Super Admin',
    active: true,
    lastActive: new Date().toISOString(),
  },
  {
    id: 'adm-2',
    name: 'Sadia Abbasi',
    email: 'safarekashmir0@gmail.com',
    role: 'Support Agent',
    active: true,
    lastActive: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
];

export const INITIAL_ACTIVITY_LOGS: ActivityLogEntry[] = [
  {
    id: 'log-1',
    category: 'ride',
    actor: 'Ayesha Farooq',
    action: 'Requested AC Car ride from Chattar Park to Upper Adda',
    timestamp: new Date(Date.now() - 1200000).toISOString(),
  },
  {
    id: 'log-2',
    category: 'driver',
    actor: 'Hamza Mir',
    action: 'Submitted new driver registration documents (Muzaffarabad)',
    timestamp: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: 'log-3',
    category: 'admin',
    actor: 'Super Admin',
    action: 'Approved driver Tariq Mahmood (MZD-4812)',
    timestamp: new Date(Date.now() - 7200000).toISOString(),
  },
  {
    id: 'log-4',
    category: 'sos',
    actor: 'Super Admin',
    action: 'Marked SOS-201 as Handled',
    timestamp: new Date(Date.now() - 86000000).toISOString(),
  },
];

export const INITIAL_WALLET_TRANSACTIONS: WalletTransaction[] = [
  {
    id: 'wtx-1',
    driverId: 'drv-1',
    driverName: 'Tariq Mahmood',
    type: 'topup',
    method: 'jazzcash',
    amount: 1000,
    balanceAfter: 4850,
    note: 'JazzCash Wallet Top-up (Ref #JC849201)',
    createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
  },
  {
    id: 'wtx-2',
    driverId: 'drv-1',
    driverName: 'Tariq Mahmood',
    type: 'commission_deduction',
    amount: -35,
    balanceAfter: 4815,
    note: '10% commission deducted for ride KG-1076',
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
  },
  {
    id: 'wtx-3',
    driverId: 'drv-22',
    driverName: 'Salman Gardezi',
    type: 'commission_deduction',
    amount: -60,
    balanceAfter: -160,
    note: '10% commission deducted for ride KG-1068 (Below Rs. 0 limit)',
    createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
  },
  {
    id: 'wtx-4',
    driverId: 'drv-17',
    driverName: 'Kashif Bukhari',
    type: 'commission_deduction',
    amount: -45,
    balanceAfter: -45,
    note: '10% commission deducted for ride KG-1062',
    createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
  },
];

