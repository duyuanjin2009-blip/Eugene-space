export const locales = {
  'zh-CN': '简体中文',
  'zh-TW': '繁體中文',
  en: 'English',
  ja: '日本語',
  ko: '한국어',
  fr: 'Français',
  de: 'Deutsch',
  es: 'Español',
  ru: 'Русский',
  pt: 'Português',
  it: 'Italiano',
  ar: 'العربية',
  th: 'ไทย',
  vi: 'Tiếng Việt',
  id: 'Bahasa Indonesia',
  auto: '跟随浏览器',
}
const keys =
  '首页|登录|注册|更多|游戏|博客|作品集|关于我|设置|工具箱|相册|资源库|活动中心|个人中心|用户账号|退出登录|返回|保存|搜索|公共聊天室|消息|好友|语言|回到顶部|关闭|密码|邮箱|提交|通知中心|管理后台|积分商城|签到|我的文章|私人图库|继续浏览'.split(
    '|',
  )
const values = {
  en: 'Home|Sign in|Sign up|More|Games|Blog|Portfolio|About|Settings|Tools|Albums|Resources|Events|Profile|Account|Sign out|Back|Save|Search|Chat room|Messages|Friends|Language|Back to top|Close|Password|Email|Submit|Notifications|Admin|Rewards|Check in|My posts|Private photos|Keep browsing',
  ja: 'ホーム|ログイン|登録|その他|ゲーム|ブログ|作品集|紹介|設定|ツール|アルバム|資料|イベント|マイページ|アカウント|ログアウト|戻る|保存|検索|チャット|メッセージ|友達|言語|上へ|閉じる|パスワード|メール|送信|通知|管理|ポイント交換|チェックイン|記事|個人写真|閲覧を続ける',
  ko: '홈|로그인|가입|더보기|게임|블로그|작품|소개|설정|도구|앨범|자료|이벤트|프로필|계정|로그아웃|뒤로|저장|검색|채팅방|메시지|친구|언어|맨 위로|닫기|비밀번호|이메일|제출|알림|관리|포인트몰|출석|내 글|비공개 사진|계속 보기',
  fr: 'Accueil|Connexion|Inscription|Plus|Jeux|Blog|Portfolio|À propos|Réglages|Outils|Albums|Ressources|Événements|Profil|Compte|Déconnexion|Retour|Enregistrer|Rechercher|Salon|Messages|Amis|Langue|En haut|Fermer|Mot de passe|Courriel|Envoyer|Notifications|Administration|Cadeaux|Pointer|Mes articles|Photos privées|Continuer',
  de: 'Start|Anmelden|Registrieren|Mehr|Spiele|Blog|Portfolio|Über mich|Einstellungen|Werkzeuge|Alben|Ressourcen|Aktionen|Profil|Konto|Abmelden|Zurück|Speichern|Suche|Chatraum|Nachrichten|Freunde|Sprache|Nach oben|Schließen|Passwort|E-Mail|Senden|Hinweise|Verwaltung|Prämien|Anwesenheit|Beiträge|Private Fotos|Weiter',
  es: 'Inicio|Acceder|Registro|Más|Juegos|Blog|Portafolio|Acerca de|Ajustes|Herramientas|Álbumes|Recursos|Eventos|Perfil|Cuenta|Salir|Volver|Guardar|Buscar|Chat|Mensajes|Amigos|Idioma|Arriba|Cerrar|Contraseña|Correo|Enviar|Avisos|Administración|Premios|Asistencia|Mis artículos|Fotos privadas|Continuar',
  ru: 'Главная|Войти|Регистрация|Ещё|Игры|Блог|Портфолио|Обо мне|Настройки|Инструменты|Альбомы|Ресурсы|События|Профиль|Аккаунт|Выйти|Назад|Сохранить|Поиск|Чат|Сообщения|Друзья|Язык|Наверх|Закрыть|Пароль|Почта|Отправить|Уведомления|Управление|Награды|Отметиться|Мои статьи|Личные фото|Продолжить',
  pt: 'Início|Entrar|Cadastro|Mais|Jogos|Blog|Portfólio|Sobre|Ajustes|Ferramentas|Álbuns|Recursos|Eventos|Perfil|Conta|Sair|Voltar|Salvar|Buscar|Chat|Mensagens|Amigos|Idioma|Topo|Fechar|Senha|E-mail|Enviar|Avisos|Administração|Prêmios|Presença|Artigos|Fotos privadas|Continuar',
  it: 'Home|Accedi|Registrati|Altro|Giochi|Blog|Portfolio|Chi sono|Impostazioni|Strumenti|Album|Risorse|Eventi|Profilo|Account|Esci|Indietro|Salva|Cerca|Chat|Messaggi|Amici|Lingua|In alto|Chiudi|Password|Email|Invia|Notifiche|Gestione|Premi|Presenza|Articoli|Foto private|Continua',
  ar: 'الرئيسية|دخول|تسجيل|المزيد|ألعاب|مدونة|أعمال|عنّي|الإعدادات|أدوات|ألبومات|موارد|فعاليات|ملفي|حساب|خروج|رجوع|حفظ|بحث|الدردشة|رسائل|أصدقاء|اللغة|إلى الأعلى|إغلاق|كلمة المرور|البريد|إرسال|إشعارات|إدارة|مكافآت|حضور|مقالاتي|صور خاصة|متابعة',
  th: 'หน้าแรก|เข้าสู่ระบบ|สมัคร|เพิ่มเติม|เกม|บล็อก|ผลงาน|เกี่ยวกับ|ตั้งค่า|เครื่องมือ|อัลบั้ม|แหล่งข้อมูล|กิจกรรม|โปรไฟล์|บัญชี|ออกจากระบบ|กลับ|บันทึก|ค้นหา|แชท|ข้อความ|เพื่อน|ภาษา|ขึ้นบน|ปิด|รหัสผ่าน|อีเมล|ส่ง|แจ้งเตือน|จัดการ|รางวัล|เช็กอิน|บทความ|รูปส่วนตัว|ดูต่อ',
  vi: 'Trang chủ|Đăng nhập|Đăng ký|Thêm|Trò chơi|Blog|Tác phẩm|Giới thiệu|Cài đặt|Công cụ|Album|Tài nguyên|Sự kiện|Hồ sơ|Tài khoản|Đăng xuất|Quay lại|Lưu|Tìm kiếm|Phòng chat|Tin nhắn|Bạn bè|Ngôn ngữ|Lên đầu|Đóng|Mật khẩu|Email|Gửi|Thông báo|Quản trị|Đổi điểm|Điểm danh|Bài viết|Ảnh riêng|Tiếp tục',
  id: 'Beranda|Masuk|Daftar|Lainnya|Gim|Blog|Karya|Tentang|Setelan|Alat|Album|Sumber daya|Acara|Profil|Akun|Keluar|Kembali|Simpan|Cari|Obrolan|Pesan|Teman|Bahasa|Ke atas|Tutup|Kata sandi|Email|Kirim|Notifikasi|Admin|Hadiah|Presensi|Tulisan|Foto pribadi|Lanjutkan',
}
export function words(lang) {
  const map = Object.fromEntries(
    (values[lang] || '').split('|').map((v, i) => [keys[i], v]),
  )
  for (const [k, v] of Object.entries({
    游戏厅: '游戏',
    作品: '作品集',
    工具: '工具箱',
    账号与登录: '用户账号',
    切换语言: '语言',
    主页: '首页',
    后台: '管理后台',
  }))
    if (map[v]) map[k] = map[v]
  return map
}
