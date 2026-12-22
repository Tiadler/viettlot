# Vietlott Lab · Trang chính và phân tích V2

## Bản web và cập nhật tự động

GitHub Actions chạy [daily.yml](.github/workflows/daily.yml) lúc 06h17 và 20h17 giờ Việt Nam. Lịch chạy có thể trễ. Mỗi lần chạy kiểm tra hai kho kết quả. Khi CSV thay đổi, hệ thống huấn luyện lại, kiểm tra dữ liệu, chạy các kiểm thử Python rồi đẩy CSV và index.html lên main. Có thể chạy thủ công ở **Actions → Refresh Vietlott dashboard → Run workflow** để dựng lại cả khi dữ liệu không đổi. Khi gặp lỗi, lần chạy dừng trước bước cập nhật Git.

Kết nối repo với Vercel bằng **Add New → Project**, chọn nhánh main và giữ thư mục gốc. Cấu hình trong vercel.json dùng Node để chép bản dashboard đã kiểm tra và giấy phép vào dist. Vercel triển khai khi main có bản mới. Không cần cài PyTorch trên Vercel hoặc lưu token Vercel trong kho. Không cần bật máy khi GitHub Actions và kết nối Git của Vercel hoạt động.

Nếu vừa cập nhật mã giao diện, chạy lại workflow thủ công để tạo index.html. Lệnh python build.py tạo lại SQLite ở máy mới. Tệp này được bỏ qua khi lưu Git.

## Xem bộ số theo kỳ

Trên Windows, mở **MoHomNay.cmd** để lấy kết quả mới và mở trang chính. Máy cần Python cùng các thư viện trong requirements.txt. Khi dữ liệu không đổi, chương trình dùng lại kết quả đã tính. Khi có kỳ mới, chương trình chạy lại phân tích. Không có tác vụ chạy nền.

Trang chính tự chọn kỳ gần nhất chưa bắt đầu theo giờ Việt Nam. Nhấn vào trò hoặc một dòng lịch để xem kỳ khác. Lúc 18h trang chuyển sang kỳ kế tiếp theo lịch thông thường của [Mega](https://vietlott.vn/vi/trung-thuong/ket-qua-trung-thuong/645?id=01544&nocatche=1) và [Power](https://vietlott.vn/vi/choi/power-6-55/cach-choi). Thứ hai không có lịch quay hai trò này. Lịch và mã kỳ tiếp theo là dự kiến, có thể thay đổi vào dịp lễ. Khi ngày dự kiến lệch với dữ liệu đã tải, trang ẩn bộ số cũ. Tệp HTML có thể chuyển lịch khi mở ngoại tuyến nhưng không tự tải thêm dữ liệu.

**Cách chọn** · Với mỗi trò, so sánh bảy mô hình V2 ở chế độ mở rộng và Logistic V1 trên cùng 30% cuối của toàn bộ lịch sử. Chọn mô hình có nhiều kỳ trùng ít nhất ba số chính nhất. Nếu bằng nhau, ưu tiên trung bình số trùng cao hơn, rồi điểm Brier thấp hơn, rồi tên theo bảng chữ cái. Tính điểm cho kỳ chưa biết tiếp theo theo lịch huấn luyện tương ứng và lấy sáu số cao nhất. Kết quả lưu tại nextDraw trong báo cáo toàn kỳ. Xem mã ở daily.py và web/home.js.

Đây là lựa chọn theo kết quả quá khứ. Dùng chính tập kiểm tra để chọn mô hình có thể khiến tỷ lệ của mô hình dẫn đầu cao hơn hiệu quả thực tế. Tỷ lệ từng mô hình không phải xác suất của bộ số mới. Với cơ chế rút đều, độc lập, mọi bộ hợp lệ của cùng sản phẩm có xác suất ngang nhau.

Mở **[index.html](index.html)** trong trình duyệt. Tệp này chứa toàn bộ dữ liệu và giao diện, dùng được khi không có mạng. Nếu nhận tệp ZIP, hãy giải nén trước khi chạy lệnh cập nhật.

Chọn trò ở thanh trên cùng. Chọn toàn bộ lịch sử, 500 kỳ hoặc 200 kỳ gần nhất. Nút **Tải CSV** xuất các kỳ trong phạm vi đã chọn, kể cả số đặc biệt Power. Mục **Lịch sử** cho phép tìm mã kỳ hoặc ngày. Các mục thống kê chỉ xét sáu số chính.

## So sánh mô hình V2

Chọn **AI · V2** và dùng **Tải kết quả CSV** để lưu dự báo từng kỳ kiểm tra của tám mô hình, số trùng và các chỉ tiêu tổng hợp. Nút Tải CSV ở đầu trang vẫn xuất kết quả quay. Có thể chuyển giữa tỷ lệ và số kỳ cho từng mức trùng 0–6, xem theo tháng, quý hoặc năm và lọc các kỳ trùng từ ba số. Các dự báo chỉ dành cho những kỳ đã có kết quả.

Kết quả dưới đây tính trên phạm vi toàn bộ lịch sử đến 22/12/2026 ở chế độ mở rộng dần. Mỗi cặp cột ghi số trùng trung bình và số kỳ trùng ít nhất ba số chính. Hàng ngẫu nhiên là kỳ vọng lý thuyết.

| Mô hình | Mega · TB | Mega · ≥ 3 / 482 kỳ | Power · TB | Power · ≥ 3 / 432 kỳ |
|---|---:|---:|---:|---:|
| Ngẫu nhiên | 0,8000 | 11,49 | 0,6545 | 5,76 |
| Logistic V1 | 0,8174 | 5 | 0,6134 | 9 |
| Logistic V2 | 0,8402 | 6 | 0,6157 | 6 |
| Random Forest | 0,8133 | 7 | 0,6597 | 6 |
| XGBoost | 0,7427 | 7 | 0,6921 | 8 |
| LightGBM | 0,7075 | 4 | 0,6782 | 7 |
| LSTM | 0,7573 | 7 | 0,6574 | 7 |
| Bayes | 0,7988 | 9 | 0,6759 | 6 |
| Ensemble | 0,7199 | 12 | 0,6713 | 3 |

Không mô hình nào có lợi thế rõ ràng ở ngưỡng 5% sau hiệu chỉnh. Trung bình số trùng và tần suất trùng ít nhất ba số có thể xếp hạng các mô hình rất khác nhau. Những kỳ thử nghiệm này đã được khảo sát ở V1. Nên đánh giá lại trên các kỳ mới trước khi diễn giải bất kỳ tín hiệu nào.

### Cách chạy backtest V2

- Giữ cùng mốc chia 70/30 như V1. Lấy phần nguyên của 70% và bỏ 100 kỳ đầu khỏi tập nhãn huấn luyện để tính đặc trưng. Huấn luyện lại ở đầu từng đợt 60 kỳ kiểm tra. Mỗi kỳ dự báo một bước, đặc trưng dùng dữ liệu tới kỳ liền trước. Mô hình có thể học lại từ các kỳ kiểm tra đã qua ở đầu đợt sau.
- Phạm vi toàn lịch sử có hai chế độ. Chế độ mở rộng dùng tất cả nhãn huấn luyện sẵn có, chế độ thứ hai dùng 300 nhãn gần nhất tại đầu đợt. Dữ liệu tạo đặc trưng như khoảng vắng, cặp, bộ ba có thể lùi xa hơn cửa sổ huấn luyện. Phạm vi 200 và 500 kỳ chỉ dùng chế độ mở rộng. Mốc Logistic V1 giữ nguyên trong cả hai chế độ.
- Logistic V2, Random Forest, XGBoost và LightGBM dùng đặc trưng V1 cùng tần suất trung bình và cực đại của cặp, bộ ba có một số ứng viên và các số thuộc kỳ liền trước. LSTM đọc chuỗi nhị phân 12 kỳ cho từng số, dùng 6 đơn vị ẩn và 3 lượt huấn luyện. Bayes dùng phân bố tiên nghiệm Beta có trung bình 6/N, trọng số 100 kỳ, cập nhật sau mỗi kỳ quan sát. Ensemble lấy trung bình cộng sáu xác suất của V2. Trường hợp đồng điểm ưu tiên số nhỏ hơn.
- Mỗi mô hình chọn sáu số. Hai kiểm định một phía lần lượt dùng tổng số trùng và số kỳ trùng ít nhất ba số. Dưới giả thuyết chọn đều, độc lập, chỉ tiêu đầu dùng tích chập phân bố siêu bội, chỉ tiêu sau dùng phân bố nhị thức với xác suất trùng từ ba số. Hiệu chỉnh Holm chung cho 124 kiểm định, gồm 62 cấu hình và hai chỉ tiêu. V1 chỉ tính một lần cho mỗi trò và phạm vi. Hai cột p hiển thị p gốc rồi p sau Holm. Các bảng theo thời gian chỉ mô tả dữ liệu.
- Monte Carlo tạo 10.000 chuỗi số trùng ngẫu nhiên theo phân bố siêu bội cho mỗi trò và phạm vi, dùng seed 20261222 + N + số kỳ kiểm tra. Khoảng 95% là phân vị 2,5% đến 97,5% dưới giả thuyết chọn đều. Phần kiểm định sử dụng phân bố chính xác. Mô phỏng riêng từng kỳ ở bảng đối chiếu dùng seed 42 như V1.

## Phân tích thống kê và mốc V1 tại ngày 22/12/2026

Đây là bản tóm tắt cố định. Mở dashboard để xem kết quả tính lại sau khi cập nhật.

| Câu hỏi | Mega 6/45 | Power 6/55 |
|---|---|---|
| Phạm vi toàn kỳ | 1.604 kỳ, 20/07/2016 – 20/12/2026 | 1.440 kỳ, 01/08/2017 – 22/12/2026 |
| Tần suất có lệch phân bố đều? | p = 0,9386 | p = 0,4202 |
| Số xuất hiện nhiều nhất | 44, có mặt 235 kỳ | 41, có mặt 182 kỳ |
| Tính độc lập qua số trùng, p nhỏ nhất sau Holm | 1,0000 | 0,0836 |
| Cặp nhiều nhất | 06–44, 07–44, 24–37 cùng 39 kỳ | 03–41 có 32 kỳ |
| Tổng 6 số, trung bình và khoảng phổ biến nhất | 137,80 và 130–139 (229 kỳ) | 169,36 và 170–179 (147 kỳ) |
| Chẵn / lẻ | 49,03% / 50,97% | 48,62% / 51,38% |
| Nhỏ / lớn | 48,89% / 51,11% | 48,56% / 51,44% |
| Khác biệt giữa hai nửa lịch sử | p = 0,3154 | p = 0,6256 |
| Số trùng mỗi kỳ của mô hình so với kỳ vọng ngẫu nhiên | 0,8174 so với 0,8000 (482 kỳ) | 0,6134 so với 0,6545 (432 kỳ) |
| Mô hình vượt ngẫu nhiên? | p = 0,3216 | p = 0,8871 |

Ở mức 5%, chưa có bằng chứng số nào hoặc cặp nào xuất hiện nhiều bất thường sau hiệu chỉnh. Chẳng hạn cặp 03–41 đứng đầu Power nhưng p sau khi xét 1.485 cặp là 0,0694. Tương tự, Power có ít số trùng hơn kỳ vọng ở độ trễ 3, với p gốc 0,0084 và p hiệu chỉnh 0,0836. Kiểm tra này chỉ đánh giá một dạng phụ thuộc giữa các kỳ.

Mô hình chưa cho thấy lợi thế dự báo. Các thứ hạng lịch sử không phải chỉ dẫn chọn số.

## Chạy và cập nhật

Đã kiểm thử trên Windows, Python 3.13, NumPy 2.2.5, SciPy 1.15.2, scikit-learn 1.6.1, requests 2.32.3, XGBoost 3.5.0, LightGBM 4.7.0 và PyTorch 2.7.0 CPU. Chỉ cần Python để tính lại hoặc cập nhật. **CapNhat.cmd** ưu tiên Python trong .venv rồi mới dùng Python mặc định. Lệnh cập nhật cần Internet và mở báo cáo khi huấn luyện xong.

Trong PowerShell tại thư mục dự án, nếu muốn cài riêng các thư viện, dùng môi trường ảo.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe build.py --update --open
```

Nếu dùng môi trường ảo, thay `python` trong các lệnh dưới bằng `.\.venv\Scripts\python.exe`.

| Lệnh | Tác dụng |
|---|---|
| `python build.py` | Đọc CSV ngoại tuyến, dựng lại SQLite và index.html |
| `python build.py --render` | Dựng lại giao diện từ SQLite sau khi kiểm tra khớp CSV, bỏ qua huấn luyện |
| `python build.py --update` | Lấy nguồn A và kiểm tra nguồn B từ năm của kỳ cuối đã có, cập nhật và tính lại |
| `python build.py --full` | Đối chiếu lại từ năm đầu tiên trên cả hai kho |
| `python -m unittest discover -s tests -v` | Chạy kiểm thử sau khi dựng dữ liệu |
| `node tests/browser.cjs` | Kiểm thử giao diện tùy chọn với playwright-core và Chromium. Đặt BROWSER_EXE thành đường dẫn trình duyệt nếu cần |

Có thể thêm `--open` để mở báo cáo. Không cần máy chủ. Việc cập nhật chạy khi bạn yêu cầu. Nguồn ngoài có thể chậm hoặc thay đổi cấu trúc. Kiểm tra ngày kỳ cuối trên dashboard. Nếu có lỗi kết nối hoặc xung đột dữ liệu, xem thông báo trong PowerShell và giữ lại bản CSV đã đối chiếu.

## Nguồn và làm sạch dữ liệu

- A · [vietvudanh/vietlott-data](https://github.com/vietvudanh/vietlott-data) với hai tệp power645.jsonl và power655.jsonl. Giấy phép MIT tại [data/LICENSE-vietlott-data.txt](data/LICENSE-vietlott-data.txt).
- B · Kết Quả Điện Toán, bảng lịch sử [Mega](https://www.ketquadientoan.com/tat-ca-ky-xo-so-mega-6-45.html) và [Power](https://www.ketquadientoan.com/tat-ca-ky-xo-so-power-655.html).
- Cột source ghi A, B hoặc AB. Mã AB cho biết ngày và bộ số khớp giữa hai kho. Có 1.354 kỳ Mega và 1.439 kỳ Power khớp. 197 kỳ Mega đầu có ở B, 53 kỳ Mega đầu năm 2024 chỉ truy xuất được từ A. Dữ liệu B được đánh số theo ngày, đối chiếu với mã A ở các kỳ giao nhau.
- Bỏ bản ghi Mega ngày 23/09/2022 lẫn vào A ở Power #00944. Dùng kỳ Power 14/10/2023 trong B, đối chiếu thêm với [VietnamBiz](https://vietnambiz.vn/ket-qua-vietlott-power-655-ngay-14102023-jackpot-2-hon-5-ty-dong-tim-thay-chu-nhan-moi-2023101419117252.htm).
- Hai kho là nguồn tổng hợp bên thứ ba, có thể có lỗi chung. Khi cần xác nhận giải thưởng, tra cứu [Vietlott](https://vietlott.vn/). Chương trình kiểm tra mã liên tục, ngày tăng dần, thứ quay, số lượng, miền giá trị, số trùng, xung đột giữa hai kho và thay đổi so với lịch sử đã lưu. Nếu có xung đột, chương trình dừng trước khi ghi dữ liệu tải về.

## Phương pháp thống kê và mốc V1

1. Mỗi kỳ có sáu số khác nhau từ 1 đến N. N bằng 45 hoặc 55. Giả thuyết tham chiếu là mọi tổ hợp đều có cùng xác suất, các kỳ độc lập. Kiểm định đồng đều dùng thống kê Pearson trên tần suất biên, nhân (N−1)/(N−6) do lấy không hoàn lại. Giá trị p xấp xỉ theo χ² với N−1 bậc tự do.
2. Mỗi số dùng kiểm định nhị thức chính xác hai phía với xác suất 6/N. Mỗi cặp dùng kiểm định đuôi trên với xác suất 30/[N(N−1)]. Hiệu chỉnh Holm riêng từng nhóm số, cặp và độ trễ. Ngưỡng 5% áp dụng trong từng nhóm, từng trò và từng phạm vi. Các phạm vi chồng lấn, không xem chúng như các lần xác nhận độc lập.
3. So sánh số trùng ở độ trễ 1–10. Với một độ trễ cố định, các cạnh so sánh tạo thành chuỗi. Dưới giả thuyết tham chiếu, phân bố số trùng với bộ trước luôn là siêu bội (N,6,6), bất kể bộ trước là gì. Dùng tích chập cho phân bố tổng, p hai phía bằng hai lần đuôi nhỏ hơn, chặn tại 1.
4. Tính phân bố tổng chính xác bằng quy hoạch động đếm tổ hợp. Số nhỏ là 01–22 với Mega và 01–27 với Power. Nhóm lớn gồm các số còn lại. Phân bố lý thuyết số chẵn và số nhỏ mỗi kỳ dùng siêu bội.
5. Chia đôi mẫu theo thời gian, kỳ dư thuộc nửa sau. So tổng bình phương chênh lệch tỷ lệ xuất hiện với 4.999 lần hoán vị nguyên kỳ, seed 20261222. Giá trị p mô phỏng tính cả quan sát gốc.
6. Hồi quy logistic dùng chung hệ số cho các số trong mỗi trò và mỗi phạm vi. Đặc trưng là tỷ lệ xuất hiện trong 1, 5, 20, 50 và 100 kỳ trước và log(1 + số kỳ vắng). Bỏ 100 kỳ đầu để tạo đặc trưng. Chuẩn hóa và huấn luyện trên phần còn lại của 70% đầu. Giữ cố định mô hình trên 30% cuối, cập nhật đặc trưng sau mỗi kỳ đã quay. Dự báo một bước tại một thời điểm.
7. Chỉ tiêu chính là số trùng trong sáu số điểm cao nhất. Mốc so sánh chính xác là 36/N. Kiểm định một phía dùng đuôi trên của tổng số trùng. Một chuỗi chọn ngẫu nhiên seed 42 chỉ để minh họa. Điểm Brier đánh giá xác suất từng số so với xác suất cố định 6/N. Không đánh giá lợi nhuận hay xác suất trúng Jackpot bằng mẫu thử này.

## Phát triển

- `history.py` đọc, chuẩn hóa và đối chiếu dữ liệu. Hai CSV trong `data/` là đầu vào ngoại tuyến.
- `analysis.py` chứa kiểm định và mốc V1. `benchmark.py` huấn luyện V2, mô phỏng và hiệu chỉnh. `build.py` tạo báo cáo và cơ sở dữ liệu. Phần V2 nằm trong trường benchmark của JSON ở bảng reports, với runs.0 cho chế độ mở rộng và runs.300 cho cửa sổ 300 kỳ.
- `web/benchmark.js` hiển thị phần AI · V2. Dùng `python build.py --render` sau khi sửa giao diện.
- Sửa giao diện ở `web/template.html`, `web/style.css` và `web/app.js`, sau đó chạy lại `python build.py`. Các thay đổi trực tiếp vào index.html sẽ bị ghi đè.
- `data/vietlott.sqlite3` có các bảng draws, main_numbers và reports. Khóa trò là 645 hoặc 655. Cột scope ghi số kỳ thực tế. Trường result chứa JSON các kết quả, gồm cả bộ số mô hình chọn trong từng kỳ kiểm tra. Ba bảng này được tạo lại mỗi lần dựng báo cáo.

Ví dụ đếm cặp Power thường gặp bằng SQL.

```sql
SELECT a.number, b.number, COUNT(*) AS appearances
FROM main_numbers a JOIN main_numbers b
  ON a.game = b.game AND a.id = b.id AND a.number < b.number
WHERE a.game = 655
GROUP BY a.number, b.number
ORDER BY appearances DESC, a.number, b.number
LIMIT 10
```
