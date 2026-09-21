# Database Reference

## Creator Discovery & Managed Advertising Platform

هذا الملف يشرح قاعدة البيانات الحالية الموجودة في `prisma/schema.prisma`، ويغطي الـ models والـ enums والعلاقات وقواعد العمل المهمة.

> هذا الملف توثيقي فقط، ولا يؤثر على تشغيل المشروع. عدم وجود Controller أو Service لميزة لم تبدأ بها لا يعتبر خطأ.

---

# 1. ما هو ERD؟

ERD اختصار لـ **Entity Relationship Diagram**، وهو رسم يوضح الجداول والحقول والعلاقات بينها.

أنواع العلاقات:

```text
1:1   واحد إلى واحد
1:N   واحد إلى كثير
N:M   كثير إلى كثير
```

من المفيد رسم ERD الآن لأنه يساعدك على فهم المشروع، اكتشاف العلاقات الناقصة، معرفة الجداول الوسيطة، ومنع تكرار البيانات قبل بناء Controllers وServices.

---

# 2. تقسيم قاعدة البيانات

## المستخدم والمصادقة

- `User`
- `RefreshToken`
- `ActionToken`

## صانع المحتوى

- `CreatorProfile`
- `CategoryOption`
- `CreatorCategory`
- `SubCategory`
- `CreatorSubCategory`
- `PlatformOption`
- `CreatorSocialAccount`

## المعلن

- `AdvertiserProfile`

## الاشتراكات والدفع

- `SubscriptionPlan`
- `Subscription`
- `PaymentMethod`
- `Payment`

## فتح بيانات التواصل

- `CreatorProfileUnlock`

## طلبات الإعلان

- `AdvertisingRequest`

---

# 3. Enums

## 3.1 Role

```text
ADMIN
CREATOR
ADVERTISER
```

يمثل دور المستخدم. وجود `ADMIN` في الـ enum لا يعني السماح بالتسجيل العام كأدمن؛ يجب أن يحدد السيرفر الأدوار المسموحة.

## 3.2 Category

التصنيفات الرئيسية لصناع المحتوى، ومنها:

```text
HOME_FURNITURE
BEAUTY
HEALTH_WELLNESS
TECHNOLOGY
INTERIOR_DESIGN
REAL_ESTATE
ART_DESIGN
AUTOMOTIVE
FASHION
FITNESS
ENTERTAINMENT
TRAVEL
FOOD_COOKING
CONSTRUCTION
KIDS_PARENTING
EDUCATION
LIFESTYLE
SOCIETY
SPORT
BUSINESS_FINANCE
```

## 3.3 VerificationStatus

```text
PENDING
APPROVED
REJECTED
```

حالة مراجعة Creator Profile حاليًا.

## 3.4 SubscriptionStatus

```text
PENDING
TRIAL
ACTIVE
EXPIRED
CANCELLED
```

## 3.5 SubscriptionType

```text
CREATOR
ADVERTISER
```

## 3.6 PaymentStatus

```text
PENDING
APPROVED
REJECTED
CANCELLED
```

## 3.7 AdvertiserType

```text
COMPANY
BRAND
AGENCY
STORE
INDIVIDUAL
```

## 3.8 AdvertisingRequestStatus

```text
NEW
CONTACTED
IN_PROGRESS
COMPLETED
CANCELLED
```

## 3.9 Currency

القيم الحالية:

```text
USD
TRY
```

إذا كانت العملة الأساسية للـ MVP هي الليرة السورية، يجب إضافة `SYP` قبل بناء الدفع الفعلي.

## 3.10 ActionTokenPurpose

```text
EMAIL_VERIFICATION
PASSWORD_RESET
ACCOUNT_UNLOCK
```

---

# 4. شرح الـ Models

## 4.1 User

جدول الحساب الأساسي لأي مستخدم: صانع محتوى أو معلن أو أدمن.

### الحقول المهمة

| الحقل | الشرح |
|---|---|
| `id` | المعرف الفريد للمستخدم، UUID. |
| `email` | البريد الإلكتروني، ويجب أن يكون فريدًا. |
| `password` | كلمة المرور بعد hashing. |
| `phone` | رقم الهاتف المرتبط بالحساب. |
| `role` | دور المستخدم. |
| `status` | حالة الحساب. |
| `emailVerified` | هل تم تأكيد البريد؟ |
| `failedLoginAttempts` | عدد محاولات الدخول الفاشلة. |
| `lockedUntil` | وقت انتهاء القفل المؤقت. |
| `createdAt` | وقت إنشاء الحساب. |
| `updatedAt` | وقت آخر تعديل. |

### العلاقات

```text
User 1 ─── 0..1 CreatorProfile
User 1 ─── 0..1 AdvertiserProfile
User 1 ─── N RefreshToken
User 1 ─── N ActionToken
User 1 ─── N Subscription
User 1 ─── N Payment
User 1 ─── N CreatorProfileUnlock
User 1 ─── N AdvertisingRequest
User 1 ─── N CreatorProfile كمراجع
User 1 ─── N Payment كمراجع
```

وجود `userId @unique` في البروفايلات يجعل العلاقة واحدًا إلى صفر أو واحد. قاعدة البيانات لا تمنع وحدها امتلاك المستخدم CreatorProfile وAdvertiserProfile معًا؛ إذا كان لكل مستخدم نوع واحد فقط، يجب فرض ذلك في Services وGuards.

---

## 4.2 RefreshToken

يخزن Refresh Tokens الخاصة بالمستخدمين.

| الحقل | الشرح |
|---|---|
| `id` | معرف السجل. |
| `userId` | صاحب التوكن. |
| `tokenHash` | نسخة hashed من التوكن. |
| `revoked` | هل تم إلغاء التوكن؟ |
| `expiresAt` | وقت انتهاء التوكن. |
| `createdAt` | وقت الإنشاء. |

### العلاقة

```text
User 1 ─── N RefreshToken
```

وجود عدة Refresh Tokens للمستخدم طبيعي عند تسجيل الدخول من عدة أجهزة. استخدام `onDelete: Cascade` يحذفها عند حذف المستخدم.

---

## 4.3 ActionToken

توكن مؤقت للعمليات الحساسة، مثل تأكيد البريد وإعادة تعيين كلمة المرور وفتح الحساب.

| الحقل | الشرح |
|---|---|
| `id` | معرف التوكن. |
| `userId` | المستخدم صاحب التوكن. |
| `tokenHash` | نسخة hashed. |
| `purpose` | غرض التوكن. |
| `used` | هل تم استخدامه؟ |
| `expiresAt` | وقت الانتهاء. |
| `createdAt` | وقت الإنشاء. |

### العلاقة

```text
User 1 ─── N ActionToken
```

---

## 4.4 CreatorProfile

بروفايل صانع المحتوى، وهو منفصل عن بيانات تسجيل الدخول في `User`.

| الحقل | الشرح |
|---|---|
| `id` | معرف البروفايل. |
| `userId` | المستخدم صاحب البروفايل، وهو فريد. |
| `bio` | النبذة. |
| `country` | الدولة. |
| `city` | المدينة. |
| `verificationStatus` | حالة مراجعة البروفايل. |
| `verificationCode` | كود التحقق الحالي. |
| `rejectionReason` | سبب الرفض. |
| `reviewedByAdminId` | الأدمن الذي راجع البروفايل. |
| `reviewedAt` | وقت المراجعة. |
| `createdAt` | وقت الإنشاء. |
| `updatedAt` | وقت التعديل. |

### العلاقات

```text
User 1 ─── 0..1 CreatorProfile
CreatorProfile 1 ─── N CreatorCategory
CreatorProfile 1 ─── N CreatorSubCategory
CreatorProfile 1 ─── N CreatorSocialAccount
CreatorProfile 1 ─── N CreatorProfileUnlock
User 1 ─── N CreatorProfile كمراجع
```

`reviewedByAdminId` يشير إلى `User.id`، ويجب أن يكون صاحب هذا الدور `ADMIN`، وهذا الشرط يفرضه التطبيق.

---

## 4.5 CategoryOption

جدول التصنيفات الرئيسية المتاحة.

| الحقل | الشرح |
|---|---|
| `id` | معرف التصنيف. |
| `name` | اسم التصنيف من enum `Category`. |
| `isActive` | هل التصنيف متاح؟ |
| `createdAt` | وقت الإنشاء. |

### العلاقات

```text
CategoryOption 1 ─── N CreatorCategory
CategoryOption 1 ─── N SubCategory
```

التصنيف الواحد يمكن أن يستخدمه عدة صناع، ويمكن أن يحتوي تصنيفات فرعية.

---

## 4.6 CreatorCategory

جدول وسيط لعلاقة كثير إلى كثير بين `CreatorProfile` و`CategoryOption`.

```text
CreatorProfile N ─── M CategoryOption
```

ويتم تنفيذها هكذا:

```text
CreatorProfile 1 ─── N CreatorCategory N ─── 1 CategoryOption
```

القيد:

```prisma
@@unique([creatorProfileId, categoryId])
```

يمنع تكرار نفس التصنيف لنفس الصانع.

---

## 4.7 SubCategory

تصنيف فرعي مرتبط بتصنيف رئيسي.

مثال:

```text
BEAUTY
├── SKINCARE
├── MAKEUP
└── HAIRCARE
```

| الحقل | الشرح |
|---|---|
| `id` | معرف التصنيف الفرعي. |
| `name` | اسم التصنيف الفرعي. |
| `categoryId` | التصنيف الرئيسي التابع له. |
| `isActive` | هل هو متاح؟ |
| `createdAt` | وقت الإنشاء. |

### العلاقة

```text
CategoryOption 1 ─── N SubCategory
```

---

## 4.8 CreatorSubCategory

جدول وسيط لعلاقة كثير إلى كثير بين صانع المحتوى والتصنيفات الفرعية.

```text
CreatorProfile N ─── M SubCategory
```

وتنفذ هكذا:

```text
CreatorProfile 1 ─── N CreatorSubCategory N ─── 1 SubCategory
```

القيد:

```prisma
@@unique([creatorProfileId, subCategoryId])
```

يمنع تكرار نفس التصنيف الفرعي للصانع.

يجب أن يتحقق الـ Service من أن التصنيف الفرعي تابع لتصنيف رئيسي اختاره الصانع.

---

## 4.9 PlatformOption

يمثل المنصات الاجتماعية المتاحة.

أمثلة:

```text
FACEBOOK
INSTAGRAM
YOUTUBE
TIKTOK
LINKEDIN
```

| الحقل | الشرح |
|---|---|
| `id` | معرف المنصة. |
| `name` | اسم المنصة. |
| `isActive` | هل يمكن استخدامها؟ |
| `createdAt` | وقت الإنشاء. |

### العلاقة

```text
PlatformOption 1 ─── N CreatorSocialAccount
```

---

## 4.10 CreatorSocialAccount

يمثل حساب صانع المحتوى على منصة اجتماعية.

| الحقل | الشرح |
|---|---|
| `id` | معرف الحساب داخل الموقع. |
| `creatorProfileId` | صاحب الحساب. |
| `platformId` | المنصة. |
| `url` | رابط الحساب. |
| `followersCount` | عدد المتابعين، اختياري. |
| `verified` | هل تم اعتماده داخل الموقع؟ |
| `createdAt` | وقت الإضافة. |

### العلاقات

```text
CreatorProfile 1 ─── N CreatorSocialAccount
PlatformOption 1 ─── N CreatorSocialAccount
```

القيد:

```prisma
@@unique([creatorProfileId, platformId])
```

هذا يحقق قرار حساب واحد فقط لكل منصة لكل صانع. التحقق التفصيلي لكل منصة لم يبدأ بعد، لذلك `verified` هو الحقل الحالي الموجود فقط.

---

## 4.11 AdvertiserProfile

بروفايل المعلن أو الشركة.

| الحقل | الشرح |
|---|---|
| `id` | معرف البروفايل. |
| `userId` | صاحب البروفايل، وهو فريد. |
| `businessName` | اسم الشركة أو النشاط. |
| `type` | نوع المعلن. |
| `category` | مجال النشاط. |
| `contactName` | اسم الشخص المسؤول. |
| `phone` | هاتف المعلن. |
| `currency` | العملة المفضلة. |
| `createdAt` | وقت الإنشاء. |
| `updatedAt` | وقت التعديل. |

### العلاقة

```text
User 1 ─── 0..1 AdvertiserProfile
```

---

## 4.12 CreatorProfileUnlock

يسجل أن معلنًا فتح بيانات صانع محتوى.

| الحقل | الشرح |
|---|---|
| `id` | معرف عملية الفتح. |
| `advertiserUserId` | المعلن الذي فتح البيانات. |
| `creatorProfileId` | البروفايل الذي تم فتحه. |
| `subscriptionId` | الاشتراك المستخدم. |
| `unlockedAt` | وقت الفتح. |

### العلاقات

```text
User 1 ─── N CreatorProfileUnlock
CreatorProfile 1 ─── N CreatorProfileUnlock
Subscription 1 ─── N CreatorProfileUnlock
```

العلاقة المنطقية:

```text
Advertiser N ─── M CreatorProfile
```

القيد الحالي:

```prisma
@@unique([advertiserUserId, creatorProfileId, subscriptionId])
```

هذا يسمح بفتح نفس الصانع مرة أخرى باستخدام اشتراك مختلف.

إذا كان الفتح دائمًا بعد أول دفع، فالقيد الأقرب غالبًا:

```prisma
@@unique([advertiserUserId, creatorProfileId])
```

أما إذا كان كل اشتراك يملك فتحات مستقلة، فقد يكون القيد الحالي مقصودًا.

---

## 4.13 SubscriptionPlan

يمثل خطة أو باقة اشتراك.

| الحقل | الشرح |
|---|---|
| `id` | معرف الخطة. |
| `name` | اسم الخطة. |
| `price` | السعر. |
| `currency` | العملة. |
| `durationDays` | مدة الخطة بالأيام. |
| `unlockLimit` | عدد الفتحات المتاحة. |
| `isActive` | هل الخطة متاحة؟ |
| `createdAt` | وقت الإنشاء. |
| `updatedAt` | وقت التعديل. |

### العلاقة

```text
SubscriptionPlan 1 ─── N Subscription
```

---

## 4.14 Subscription

يمثل اشتراك مستخدم معين.

| الحقل | الشرح |
|---|---|
| `id` | معرف الاشتراك. |
| `userId` | المستخدم صاحب الاشتراك. |
| `planId` | الخطة، وهي اختيارية حاليًا. |
| `type` | نوع الاشتراك. |
| `status` | حالة الاشتراك. |
| `startsAt` | وقت البداية. |
| `endsAt` | وقت النهاية. |
| `trialEndsAt` | نهاية الفترة التجريبية. |
| `createdAt` | وقت الإنشاء. |
| `updatedAt` | وقت التعديل. |

### العلاقات

```text
User 1 ─── N Subscription
SubscriptionPlan 1 ─── N Subscription
Subscription 1 ─── N Payment
Subscription 1 ─── N CreatorProfileUnlock
```

`planId` اختياري، ولذلك يمكن حاليًا إنشاء اشتراك بلا خطة مرتبطة. إذا لم يكن ذلك مقصودًا، يتم منعه في Service أو جعله مطلوبًا لاحقًا.

---

## 4.15 PaymentMethod

يمثل طريقة الدفع المتاحة.

أمثلة:

```text
Syriatel Cash
MTN Cash
Bank Transfer
```

| الحقل | الشرح |
|---|---|
| `id` | معرف طريقة الدفع. |
| `name` | اسم الطريقة. |
| `instructions` | تعليمات الدفع. |
| `identifier` | رقم أو معرف الحساب المستقبل. |
| `isActive` | هل الطريقة متاحة؟ |
| `createdAt` | وقت الإنشاء. |

### العلاقة

```text
PaymentMethod 1 ─── N Payment
```

---

## 4.16 Payment

يمثل طلب دفع أو إثبات دفع.

| الحقل | الشرح |
|---|---|
| `id` | معرف الدفع. |
| `userId` | المستخدم صاحب الدفع. |
| `subscriptionId` | الاشتراك المرتبط. |
| `paymentMethodId` | طريقة الدفع. |
| `amount` | المبلغ. |
| `currency` | العملة. |
| `status` | حالة الدفع. |
| `transactionReference` | رقم العملية، اختياري. |
| `proofFileUrl` | رابط إثبات الدفع. |
| `firstReviewedByAdminId` | أول أدمن فتح الطلب. |
| `firstReviewedAt` | وقت أول مراجعة. |
| `approvedOrRejectedAt` | وقت القرار النهائي. |
| `createdAt` | وقت الإنشاء. |
| `updatedAt` | وقت التعديل. |

### العلاقات

```text
User 1 ─── N Payment كصاحب الدفع
Subscription 1 ─── N Payment
PaymentMethod 1 ─── N Payment
User 1 ─── N Payment كأدمن مراجع
```

لأن `User` مرتبط بالدفع بدورين مختلفين، تم استخدام relation name مخصص مثل `PaymentReviewedBy` في Prisma.

---

## 4.17 AdvertisingRequest

يمثل طلبًا إعلانيًا ينشئه المعلن.

| الحقل | الشرح |
|---|---|
| `id` | معرف الطلب. |
| `advertiserUserId` | المعلن صاحب الطلب. |
| `businessInformation` | معلومات النشاط. |
| `productOrService` | المنتج أو الخدمة. |
| `objective` | الهدف الإعلاني. |
| `targetAudience` | الجمهور المستهدف. |
| `preferredPlatforms` | المنصات المفضلة. |
| `preferredCountry` | الدولة المفضلة. |
| `preferredCity` | المدينة المفضلة. |
| `budget` | الميزانية. |
| `expectedTimeline` | المدة المتوقعة. |
| `additionalRequirements` | متطلبات إضافية. |
| `contactInformation` | معلومات التواصل. |
| `status` | حالة الطلب. |
| `createdAt` | وقت الإنشاء. |
| `updatedAt` | وقت التعديل. |

### العلاقة

```text
User 1 ─── N AdvertisingRequest
```

المعلن الواحد يستطيع إنشاء عدة طلبات إعلانية.

---

# 5. مخطط العلاقات العام

```text
User
├── 0..1 CreatorProfile
│   ├── N CreatorCategory ─── 1 CategoryOption
│   ├── N CreatorSubCategory ─── 1 SubCategory ─── 1 CategoryOption
│   ├── N CreatorSocialAccount ─── 1 PlatformOption
│   └── N CreatorProfileUnlock
│
├── 0..1 AdvertiserProfile
├── N RefreshToken
├── N ActionToken
├── N Subscription
├── N Payment
├── N CreatorProfileUnlock
└── N AdvertisingRequest

SubscriptionPlan
└── N Subscription
    ├── N Payment
    └── N CreatorProfileUnlock

PaymentMethod
└── N Payment
```

---

# 6. Mermaid ERD

يمكن نسخ هذا الجزء في محرر يدعم Mermaid:

```mermaid
erDiagram
    User ||--o| CreatorProfile : owns
    User ||--o| AdvertiserProfile : owns
    User ||--o{ RefreshToken : has
    User ||--o{ ActionToken : has
    User ||--o{ Subscription : has
    User ||--o{ Payment : creates
    User ||--o{ AdvertisingRequest : creates
    User ||--o{ CreatorProfileUnlock : performs
    User ||--o{ CreatorProfile : reviews
    User ||--o{ Payment : reviews

    CreatorProfile ||--o{ CreatorCategory : selects
    CategoryOption ||--o{ CreatorCategory : contains

    CreatorProfile ||--o{ CreatorSubCategory : selects
    SubCategory ||--o{ CreatorSubCategory : contains
    CategoryOption ||--o{ SubCategory : owns

    CreatorProfile ||--o{ CreatorSocialAccount : owns
    PlatformOption ||--o{ CreatorSocialAccount : represents

    CreatorProfile ||--o{ CreatorProfileUnlock : receives
    Subscription ||--o{ CreatorProfileUnlock : authorizes

    SubscriptionPlan ||--o{ Subscription : defines
    Subscription ||--o{ Payment : has
    PaymentMethod ||--o{ Payment : used_by
```

---

# 7. هل العلاقات الحالية صحيحة؟

العلاقات الأساسية صحيحة كبداية:

```text
User 1 ─── 0..1 CreatorProfile
User 1 ─── 0..1 AdvertiserProfile
User 1 ─── N RefreshToken
User 1 ─── N ActionToken
CreatorProfile N ─── M CategoryOption
CreatorProfile N ─── M SubCategory
CategoryOption 1 ─── N SubCategory
CreatorProfile N ─── M PlatformOption
SubscriptionPlan 1 ─── N Subscription
Subscription 1 ─── N Payment
PaymentMethod 1 ─── N Payment
User 1 ─── N AdvertisingRequest
```

---

# 8. قواعد العمل التي لا تفرضها قاعدة البيانات وحدها

هذه القواعد تحتاج Services وGuards:

- لا يمكن للمستخدم العام إنشاء Admin.
- لا يمكن لمستخدم Advertiser إنشاء CreatorProfile إذا كان نوع المستخدم واحدًا فقط.
- لا يمكن لمستخدم Creator إنشاء AdvertiserProfile إذا كان نوع المستخدم واحدًا فقط.
- الأدمن الذي يراجع يجب أن يكون دوره `ADMIN`.
- تحديد الحد الأقصى للتصنيفات الرئيسية.
- تحديد الحد الأقصى للتصنيفات الفرعية.
- التصنيف الفرعي يجب أن يتبع تصنيفًا رئيسيًا اختاره الصانع.
- منع المعلن من فتح بيانات غير متاحة.
- عدم عرض بيانات التواصل الخاصة قبل الدفع أو السماح.
- منع استخدام اشتراك منتهي.
- منع تكرار الفتح حسب نموذج الدفع المعتمد.
- عدم إظهار البروفايل قبل الموافقة المطلوبة.

---

# 9. هل يجب رسم ERD؟

نعم، يفضل رسمه الآن.

ضع هذه الجداول في الرسم:

```text
User
CreatorProfile
AdvertiserProfile
RefreshToken
ActionToken
CategoryOption
CreatorCategory
SubCategory
CreatorSubCategory
PlatformOption
CreatorSocialAccount
SubscriptionPlan
Subscription
PaymentMethod
Payment
CreatorProfileUnlock
AdvertisingRequest
```

لا تحتاج رسم الـ enums كجداول مستقلة؛ يكفي كتابتها كملاحظات بجانب الجداول.

---

# 10. الخلاصة

قاعدة البيانات الحالية منظمة بشكل جيد كبداية، والعلاقات الأساسية صحيحة.

أهم العلاقات:

```text
User 1 ─── 0..1 CreatorProfile
User 1 ─── 0..1 AdvertiserProfile
User 1 ─── N RefreshToken
User 1 ─── N ActionToken
CreatorProfile N ─── M CategoryOption
CreatorProfile N ─── M SubCategory
CategoryOption 1 ─── N SubCategory
CreatorProfile N ─── M PlatformOption
SubscriptionPlan 1 ─── N Subscription
Subscription 1 ─── N Payment
PaymentMethod 1 ─── N Payment
Advertiser N ─── M CreatorProfile عبر CreatorProfileUnlock
User 1 ─── N AdvertisingRequest
```

لا تحتاج إعادة بناء قاعدة البيانات من الصفر. قبل بناء الأجزاء المرتبطة بالدفع وفتح التواصل، ثبّت قرارات:

1. هل المستخدم له دور واحد فقط؟
2. هل فتح التواصل دائم أم مرتبط بالاشتراك؟
3. هل العملة الأساسية هي `SYP`؟
