import { SubjectCategory } from '@prisma/client';

export interface SeedSubject {
  code: string;
  name: string;
  category: SubjectCategory;
  group: string;
  description: string;
  icon: string;
  order: number;
}

export const INITIAL_SUBJECTS: SeedSubject[] = [
  // A. Đại cương đại học - Toán học
  {
    code: 'GT1',
    name: 'Giải tích 1',
    category: SubjectCategory.UNIVERSITY,
    group: 'Toán học',
    description: 'Giới hạn, liên tục, đạo hàm, vi phân, khai triển Taylor và tích phân hàm một biến.',
    icon: 'Sigma',
    order: 1,
  },
  {
    code: 'GT2',
    name: 'Giải tích 2',
    category: SubjectCategory.UNIVERSITY,
    group: 'Toán học',
    description: 'Hàm nhiều biến, đạo hàm riêng, cực trị, tích phân bội, tích phân đường và mặt.',
    icon: 'Compass',
    order: 2,
  },
  {
    code: 'GT3',
    name: 'Giải tích 3',
    category: SubjectCategory.UNIVERSITY,
    group: 'Toán học',
    description: 'Chuỗi số, chuỗi hàm, chuỗi lũy thừa, chuỗi Fourier và phương trình vi phân.',
    icon: 'Activity',
    order: 3,
  },
  {
    code: 'DS',
    name: 'Đại số tuyến tính',
    category: SubjectCategory.UNIVERSITY,
    group: 'Toán học',
    description: 'Ma trận, định thức, hệ phương trình tuyến tính, không gian vectơ, chéo hóa và dạng toàn phương.',
    icon: 'Grid3x3',
    order: 4,
  },

  // A. Đại cương đại học - Vật lý & Khoa học
  {
    code: 'VLDC1',
    name: 'Vật lý đại cương 1',
    category: SubjectCategory.UNIVERSITY,
    group: 'Vật lý & Khoa học',
    description: 'Cơ học chất điểm, cơ học vật rắn, các định luật bảo toàn và nhiệt động lực học.',
    icon: 'Atom',
    order: 5,
  },
  {
    code: 'VLDC2',
    name: 'Vật lý đại cương 2',
    category: SubjectCategory.UNIVERSITY,
    group: 'Vật lý & Khoa học',
    description: 'Tĩnh điện học, dòng điện không đổi, từ trường, cảm ứng điện từ và trường điện từ.',
    icon: 'Zap',
    order: 6,
  },
  {
    code: 'VLDC3',
    name: 'Vật lý đại cương 3',
    category: SubjectCategory.UNIVERSITY,
    group: 'Vật lý & Khoa học',
    description: 'Quang học sóng, giao thoa, nhiễu xạ, lượng tử ánh sáng và cơ học lượng tử cơ bản.',
    icon: 'Sparkles',
    order: 7,
  },
  {
    code: 'HHDC',
    name: 'Hóa học đại cương',
    category: SubjectCategory.UNIVERSITY,
    group: 'Vật lý & Khoa học',
    description: 'Cấu tạo nguyên tử, liên kết hóa học, nhiệt động, động học, cân bằng và điện hóa.',
    icon: 'FlaskConical',
    order: 8,
  },

  // A. Đại cương đại học - Tin học
  {
    code: 'THDC',
    name: 'Tin học đại cương',
    category: SubjectCategory.UNIVERSITY,
    group: 'Tin học',
    description: 'Hệ đếm, biểu diễn dữ liệu, kiến trúc máy tính, hệ điều hành, mạng và tư duy thuật toán.',
    icon: 'Cpu',
    order: 9,
  },
  {
    code: 'LTC',
    name: 'Lập trình C',
    category: SubjectCategory.UNIVERSITY,
    group: 'Tin học',
    description: 'Cú pháp C chuẩn, hàm, mảng, chuỗi, con trỏ, struct và thao tác tệp.',
    icon: 'Terminal',
    order: 10,
  },
  {
    code: 'PY',
    name: 'Lập trình Python cơ bản',
    category: SubjectCategory.UNIVERSITY,
    group: 'Tin học',
    description: 'Cú pháp Python, cấu trúc dữ liệu cơ bản, hàm, xử lý chuỗi, file và ngoại lệ.',
    icon: 'Code2',
    order: 11,
  },
  {
    code: 'CTDL',
    name: 'Nhập môn Cấu trúc dữ liệu và giải thuật',
    category: SubjectCategory.UNIVERSITY,
    group: 'Tin học',
    description: 'Big-O, danh sách liên kết, stack/queue, cây, bảng băm, sắp xếp và duyệt đồ thị.',
    icon: 'GitBranch',
    order: 12,
  },

  // A. Đại cương đại học - Lý luận chính trị
  {
    code: 'TRIET',
    name: 'Triết học Mác – Lênin',
    category: SubjectCategory.UNIVERSITY,
    group: 'Lý luận chính trị',
    description: 'Chủ nghĩa duy vật biện chứng, phép biện chứng duy vật và chủ nghĩa duy vật lịch sử.',
    icon: 'Scale',
    order: 13,
  },
  {
    code: 'KTCT',
    name: 'Kinh tế chính trị Mác – Lênin',
    category: SubjectCategory.UNIVERSITY,
    group: 'Lý luận chính trị',
    description: 'Hàng hóa, giá trị thặng dư, tích lũy tư bản, kinh tế thị trường định hướng XHCN.',
    icon: 'Coins',
    order: 14,
  },
  {
    code: 'CNXH',
    name: 'Chủ nghĩa xã hội khoa học',
    category: SubjectCategory.UNIVERSITY,
    group: 'Lý luận chính trị',
    description: 'Sứ mệnh lịch sử giai cấp công nhân, thời kỳ quá độ, dân chủ và nhà nước XHCN.',
    icon: 'Landmark',
    order: 15,
  },
  {
    code: 'LSD',
    name: 'Lịch sử Đảng Cộng sản Việt Nam',
    category: SubjectCategory.UNIVERSITY,
    group: 'Lý luận chính trị',
    description: 'Lịch sử hình thành, lãnh đạo đấu tranh giải phóng dân tộc và công cuộc Đổi mới.',
    icon: 'Flag',
    order: 16,
  },
  {
    code: 'TTHCM',
    name: 'Tư tưởng Hồ Chí Minh',
    category: SubjectCategory.UNIVERSITY,
    group: 'Lý luận chính trị',
    description: 'Hệ thống quan điểm về độc lập dân tộc, CNXH, Đảng, Nhà nước và đạo đức cách mạng.',
    icon: 'BookMarked',
    order: 17,
  },

  // B. Phổ thông (chương trình lớp 12)
  {
    code: 'TOAN12',
    name: 'Toán 12',
    category: SubjectCategory.HIGH_SCHOOL,
    group: 'Chương trình lớp 12',
    description: 'Khảo sát hàm số, mũ-logarit, nguyên hàm-tích phân, hình học Oxyz và xác suất.',
    icon: 'Calculator',
    order: 18,
  },
  {
    code: 'VAN12',
    name: 'Ngữ văn 12',
    category: SubjectCategory.HIGH_SCHOOL,
    group: 'Chương trình lớp 12',
    description: 'Đọc hiểu văn bản, biện pháp tu từ, văn học Việt Nam hiện đại và nghị luận.',
    icon: 'Feather',
    order: 19,
  },
  {
    code: 'ANH12',
    name: 'Tiếng Anh 12',
    category: SubjectCategory.HIGH_SCHOOL,
    group: 'Chương trình lớp 12',
    description: 'Ngữ âm, ngữ pháp trọng tâm lớp 12, từ vựng chuyên đề và kỹ năng đọc hiểu THPT.',
    icon: 'GraduationCap',
    order: 20,
  },
  {
    code: 'LY12',
    name: 'Vật lý 12',
    category: SubjectCategory.HIGH_SCHOOL,
    group: 'Chương trình lớp 12',
    description: 'Vật lý nhiệt, khí lý tưởng, từ trường, cảm ứng điện từ và vật lý hạt nhân.',
    icon: 'Orbit',
    order: 21,
  },
  {
    code: 'HOA12',
    name: 'Hóa học 12',
    category: SubjectCategory.HIGH_SCHOOL,
    group: 'Chương trình lớp 12',
    description: 'Este-lipit, cacbohidrat, amin-protein, polime, điện hóa và kim loại.',
    icon: 'TestTube2',
    order: 22,
  },
  {
    code: 'SINH12',
    name: 'Sinh học 12',
    category: SubjectCategory.HIGH_SCHOOL,
    group: 'Chương trình lớp 12',
    description: 'Cơ chế di truyền phân tử, quy luật di truyền, di truyền quần thể, tiến hóa và sinh thái.',
    icon: 'Dna',
    order: 23,
  },

  // C. Ngoại ngữ
  {
    code: 'ENG',
    name: 'Tiếng Anh (tổng quát)',
    category: SubjectCategory.LANGUAGE,
    group: 'Ngoại ngữ',
    description: 'Tiếng Anh giao tiếp và học thuật tổng quát từ cơ bản đến nâng cao (A2–C1).',
    icon: 'Languages',
    order: 24,
  },
  {
    code: 'CHN',
    name: 'Tiếng Trung',
    category: SubjectCategory.LANGUAGE,
    group: 'Ngoại ngữ',
    description: 'Hán ngữ chuẩn, Pinyin, chữ Hán thông dụng, lượng từ và ngữ pháp HSK 1–4.',
    icon: 'MessageSquare',
    order: 25,
  },
  {
    code: 'KOR',
    name: 'Tiếng Hàn',
    category: SubjectCategory.LANGUAGE,
    group: 'Ngoại ngữ',
    description: 'Bảng chữ cái Hangul, tiểu từ, chia thì, kính ngữ và giao tiếp TOPIK I–II.',
    icon: 'Globe',
    order: 26,
  },
];
