# n8n-nodes-onec

**1C:Enterprise** üçün [n8n](https://n8n.io) node-u: 1C məlumatlarını n8n iş axınlarından oxuyun, yazın və izləyin. Hazırlayan: [KodYaz](https://kodyaz.az).

[English](README.md)

## Qurulma

1. 1C tərəfdə hazır [1C Universal API](https://github.com/kodyazaz/1c-universal-api) genişlənməsini quraşdırın və ya HTTP servisini əl ilə qurun: [təlimat](docs/1c-setup.az.md).
2. n8n-də **Settings → Community Nodes → Install** bölməsinə `n8n-nodes-onec` yazın.
3. **1C API** credential yaradın: Base URL (`http://server/baza/hs/api`), istifadəçi və şifrə.

İnteqrasiya üçün ayrıca, minimum hüquqlu 1C istifadəçisi yaradın, administrator hesabından istifadə etməyin və servisi HTTPS ilə dərc edin.

## Əməliyyatlar

| Əməliyyat | Nə edir |
|---|---|
| Get Metadata | Soraqça, sənəd və reyestrlərin siyahısı |
| Get Records | Səhifələmə və tarix filtri ilə oxuma |
| Count Records | Qeydlərin sayı |
| Get Structure | Sahə adları, tipləri və nümunələr |
| Create or Update | Soraqça elementi yazır və ya sənəd yaradır |
| Batch Read | Bir neçə obyekti bir nəticədə oxuyur |
| Raw Request | Servisin istənilən ünvanına GET sorğusu |
| Watch New Documents | Əvvəlki yoxlamadan sonrakı tarixli sənədlər |
| Watch Metadata Changes | Əlavə edilən və silinən obyektlər |

## Bilməli olduğunuz

- POST sorğuları təkrarlanmır. Yazma xətasından sonra yenidən işə salmazdan əvvəl 1C-ni yoxlayın.
- İş axınının saat qurşağını 1C serverinin saat qurşağı ilə eyni qoyun.
- Yeni sənəd izləməsi sənəd tarixinə görədir: keçmiş tarixlə sonradan daxil edilən sənəd görünmür.

## Əlaqə

info@kodyaz.az · kodyaz.az · +994 10 101 31 41

## Lisenziya

[MIT](LICENSE.md) © 2026 KodYaz
