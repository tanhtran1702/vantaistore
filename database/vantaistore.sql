-- Tạo database nếu chưa tồn tại
IF DB_ID(N'vantai_store') IS NULL
BEGIN
    CREATE DATABASE vantai_store;
END
GO

USE vantai_store;
GO

-- Xóa bảng cũ theo đúng thứ tự khóa ngoại (nếu đã tồn tại)
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS product_variants;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS users;
GO

-- 1. Bảng tài khoản (Admin & Khách hàng)
CREATE TABLE users (
  id INT IDENTITY(1,1) PRIMARY KEY,
  full_name NVARCHAR(100) NOT NULL,
  email NVARCHAR(100) NOT NULL UNIQUE,
  password NVARCHAR(255) NOT NULL,
  role NVARCHAR(10) NOT NULL DEFAULT 'user'
    CONSTRAINT chk_user_role CHECK (role IN ('admin', 'user')),
  created_at DATETIME DEFAULT GETDATE(),
  CONSTRAINT chk_user_gmail
    CHECK (role = 'admin' OR LOWER(email) LIKE '%@gmail.com')
);

-- 2. Bảng sản phẩm giày dép
CREATE TABLE products (
  id INT IDENTITY(1,1) PRIMARY KEY,
  name NVARCHAR(150) NOT NULL,
  brand NVARCHAR(80) NOT NULL,
  category NVARCHAR(50) NOT NULL,
  price INT NOT NULL DEFAULT 0 CHECK (price >= 0),
  image NVARCHAR(MAX),
  description NVARCHAR(MAX),
  created_at DATETIME DEFAULT GETDATE()
);

-- 3. Bảng biến thể Size & Tồn kho
CREATE TABLE product_variants (
  id INT IDENTITY(1,1) PRIMARY KEY,
  product_id INT NOT NULL,
  size TINYINT NOT NULL,
  stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  CONSTRAINT unique_product_size UNIQUE (product_id, size),
  CONSTRAINT fk_variant_product
    FOREIGN KEY (product_id) REFERENCES products(id)
    ON DELETE CASCADE
);

-- 4. Bảng đơn hàng (Đồng bộ đầy đủ thanh toán COD & VietQR)
CREATE TABLE orders (
  id INT IDENTITY(1,1) PRIMARY KEY,
  order_code NVARCHAR(20) NOT NULL UNIQUE,
  user_id INT NULL,
  user_email NVARCHAR(100) NULL,
  customer_name NVARCHAR(100) NOT NULL,
  customer_phone NVARCHAR(20) NOT NULL,
  customer_address NVARCHAR(MAX) NOT NULL,
  total_price INT NOT NULL DEFAULT 0 CHECK (total_price >= 0),
  payment_method NVARCHAR(10) NOT NULL DEFAULT 'COD'
    CHECK (payment_method IN ('COD', 'QR')),
  payment_status NVARCHAR(50) NOT NULL DEFAULT N'Thanh toán khi nhận hàng'
    CHECK (payment_status IN (
      N'Thanh toán khi nhận hàng',
      N'Chờ xác nhận chuyển khoản',
      N'Đã thanh toán'
    )),
  transfer_content NVARCHAR(100) NULL,
  paid_at DATETIME NULL DEFAULT NULL,
  status NVARCHAR(30) NOT NULL DEFAULT N'Chờ xác nhận'
    CHECK (status IN (N'Chờ xác nhận', N'Đang giao', N'Đã giao', N'Đã hủy')),
  created_at DATETIME DEFAULT GETDATE(),
  updated_at DATETIME NULL DEFAULT NULL,
  CONSTRAINT fk_order_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE SET NULL
);

CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_payment ON orders(payment_method, payment_status);

-- 5. Bảng chi tiết từng đôi giày trong đơn hàng
CREATE TABLE order_items (
  id INT IDENTITY(1,1) PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NULL,
  product_name NVARCHAR(150) NOT NULL,
  product_image NVARCHAR(MAX) NULL,
  size TINYINT NOT NULL,
  quantity INT NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  price INT NOT NULL DEFAULT 0 CHECK (price >= 0),
  CONSTRAINT fk_item_order
    FOREIGN KEY (order_id) REFERENCES orders(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_item_product
    FOREIGN KEY (product_id) REFERENCES products(id)
    ON DELETE SET NULL
);
GO

-- Trigger tự động cập nhật cột updated_at khi sửa đơn hàng (thay cho ON UPDATE CURRENT_TIMESTAMP của MySQL)
CREATE TRIGGER trg_orders_updated_at
ON orders
AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  UPDATE o
  SET updated_at = GETDATE()
  FROM orders o
  INNER JOIN inserted i ON o.id = i.id;
END;
GO

-- ==========================================================
-- DỮ LIỆU MẪU ĐỒNG BỘ 20 SẢN PHẨM CỦA VĂN TÀI STORE
-- ==========================================================

INSERT INTO users (full_name, email, password, role) VALUES
(N'Quản trị viên', 'admin@shoestore.vn', '123', 'admin');

-- Cho phép chèn ID cố định 1 -> 20 vào bảng products
SET IDENTITY_INSERT products ON;

INSERT INTO products (id, name, brand, category, price, image, description) VALUES
(1, N'Onitsuka Tiger MEXICO 66', N'Onitsuka Tiger', N'Sneaker', 3600000, 'https://images.asics.com/is/image/asics/1183C102_250_SR_RT_GLB?qlt=100&wid=1280&hei=1452&bgc=255,255,255&resMode=bisharp', N'Mẫu giày dép mới nhập kho.'),
(2, N'Onitsuka Tiger MEXICO 66', N'Onitsuka Tiger', N'Sneaker', 3600000, 'https://images.asics.com/is/image/asics/1183A201_126_SB_FR_GLB?qlt=100&wid=1024&hei=768&bgc=255,255,255&resMode=bisharp', N'Mẫu giày dép mới nhập kho.'),
(3, N'Giày Sneaker Nữ Nike Court Vision Lo - Be', N'Nike', N'Sneaker', 1600000, 'https://supersports.com.vn/cdn/shop/files/IM7799-133-1.jpg?v=1766723081&width=1000', N'Mẫu giày dép mới nhập kho.'),
(4, N'Giày Nike Air Force 1 Low ‘Year of the Snake’ HV5990-172', N'Nike', N'Sneaker', 2300000, 'https://sneakerdaily.vn/wp-content/uploads/2024/12/Giay-Nike-Air-Force-1-Low-Year-of-the-Snake-HV5990-172.jpg', N'Mẫu giày dép mới nhập kho.'),
(5, N'Giày Nike Air Jordan 1 ''Pinka'' IH0823-611', N'Nike', N'Sneaker', 2500000, 'https://authentic-shoes.com/_next/image?url=https%3A%2F%2Fcms.authentic-shoes.com%2Fstorage%2F2025%2F02%2Ftai-xuong-2026-01-23T161856.825.webp&w=1920&q=90', N'Mẫu giày dép mới nhập kho.'),
(6, N'Giày running adidas nam JQ2622', N'Adidas', N'Chạy bộ', 1400000, 'https://cdn.hstatic.net/products/200000174405/untitled_design_668d9338cdfa4e539972842747fa9711_master.png', N'Mẫu giày dép mới nhập kho.'),
(7, N'Giày Advantage', N'Adidas', N'Sneaker', 900000, 'https://assets.adidas.com/images/h_2000,f_auto,q_auto,fl_lossy,c_fill,g_auto/83f6e5c446fb4421a66543034f7a8c70_9366/Giay_Advantage_trang_GZ5300_HM1.jpg', N'Giày mang phong cách cổ điển với phom dáng hiện đại.'),
(8, N'Nike Air Force 1 Low White', N'Nike', N'Sneaker', 2500000, 'https://sneakerholicvietnam.vn/wp-content/uploads/2021/07/nike-air-force-1-low-white-315115-112-2.jpg', N'Mẫu giày dép mới nhập kho.'),
(9, N'Air Jordan 1 Low – Sail Baroque', N'Nike', N'Sneaker', 2500000, 'https://sneakerholicvietnam.vn/wp-content/uploads/2026/11/22.jpg', N'Mẫu giày dép mới nhập kho.'),
(10, N'Air Jordan 1 Low UNC', N'Nike', N'Sneaker', 2500000, 'https://sneakerholicvietnam.vn/wp-content/uploads/2021/06/air-jordan-1-low-unc-AO9944-441-1.jpg', N'Mẫu giày dép mới nhập kho.'),
(11, N'GIÀY NIKE AIR JORDAN 1 LOW '' PANDA ''', N'Nike', N'Sneaker', 2500000, 'https://cdn.hstatic.net/products/200001141413/7-1_aafe338663b04f0fb18bb0bd9e250973_master.png', N'Chất liệu: Upper da thật kết hợp da tổng hợp, đế cao su bền bỉ'),
(12, N'GIÀY SAMBA OG', N'Adidas', N'Sneaker', 900000, 'https://assets.adidas.com/images/h_2000,f_auto,q_auto,fl_lossy,c_fill,g_auto/ab7335bbb6de4f2dac485444f2e329b8_9366/GIAY_SAMBA_OG_nau_KK3273_01_00_standard.jpg', N'Giày với phần thân giày bằng da, mang phong cách cổ điển cùng dây buộc để tạo độ chắc chắn.'),
(13, N'Dép quai ngang Adilette Aqua', N'Adidas', N'Dép', 450000, 'https://assets.adidas.com/images/h_2000,f_auto,q_auto,fl_lossy,c_fill,g_auto/cb1316406e584892bdb3a991001bd46d_9366/Dep_quai_ngang_Adilette_Aqua_DJen_F35543_01_standard.jpg', N'Dép quai ngang để đi sau khi bơi với lớp đệm tăng cường.'),
(14, N'Giày Gucci Sao', N'Gucci', N'Sneaker', 5000000, 'https://media.gucci.com/style/DarkGray_Center_0_0_980x980/1586430903/386750_02JQ0_9073_002_100_0000_Light-Mens-Ace-embroidered-trainers.jpg', N'Mẫu giày dép mới nhập kho.'),
(15, N'Giày Golden Goose Super-Star White Blue', N'Golden Goose Deluxe Brand', N'Sneaker', 10000000, 'https://www.jordan1.vn/wp-content/uploads/2023/11/img01_645a6ab7b91b49229471bd7c609ccc5a.webp', N'Mẫu giày dép mới nhập kho.'),
(16, N'GIÀY SAMBA OG', N'Adidas', N'Sneaker', 900000, 'https://assets.adidas.com/images/h_2000,f_auto,q_auto,fl_lossy,c_fill,g_auto/83e640f71cc04410a84ec2bbfccc532e_9366/GIAY_SAMBA_OG_Mau_xanh_da_troi_KK2273_01_00_standard.jpg', N'Giày classic với thân giày bằng chất liệu tổng hợp và đế ngoài bằng cao su, mang lại sự thoải mái và độ bền cao.'),
(17, N'Giày Samba OG', N'Adidas', N'Sneaker', 900000, 'https://assets.adidas.com/images/w_766,h_766,f_auto,q_auto,fl_lossy,c_fill,g_auto/50fe216039844bbfb569dcca3d408081_9366/GIAY_SAMBA_OG_KK2267_15_hover_standard.jpg', N'Mẫu giày dép mới nhập kho.'),
(18, N'Crocs SpiderMan', N'Crocs', N'Dép', 450000, 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQGYUn3pq0_Uo7Y8sUp-B2NEie4qX--GRcGIAowegS09w&s=10', N'Mẫu giày dép mới nhập kho.'),
(19, N'GIÀY CHẠY BỘ RESPONSE 2', N'Adidas', N'Chạy bộ', 2000000, 'https://assets.adidas.com/images/c_fill,g_auto,w_1200,h_630,f_auto,q_auto/w_500,f_auto,q_auto/e86339843d9744ad9281c6e9eab6111d_9366/GIAY_CHAY_BO_RESPONSE_2_trang_KJ1747_HM1.jpg', N'Tự tin chinh phục từng dặm đường với đôi giày sở hữu lớp đệm đế giữa Cloudfoam+ EVA, mang lại cảm giác thoải mái và đàn hồi vượt trội.'),
(20, N'Air Jordan 1 Low Jade Smoke', N'Nike', N'Sneaker', 4450000, 'https://cdn.vuahanghieu.com/unsafe/0x900/left/top/smart/filters:quality(90)/https://admin.vuahanghieu.com/upload/product/2024/03/giay-the-thao-nike-air-jordan-1-low-jade-smoke-dc0774-001-phoi-mau-size-40-65fceb31675dc-22032024092137.jpg', N'Mẫu giày dép mới nhập kho.');

SET IDENTITY_INSERT products OFF;

INSERT INTO product_variants (product_id, size, stock) VALUES
(1, 38, 5), (1, 39, 5), (1, 40, 5), (1, 41, 5), (1, 42, 5),
(2, 38, 5), (2, 39, 5), (2, 40, 5), (2, 41, 5), (2, 42, 5),
(3, 38, 5), (3, 39, 5), (3, 40, 5), (3, 41, 5), (3, 42, 5),
(4, 38, 5), (4, 39, 5), (4, 40, 5), (4, 41, 5), (4, 42, 5),
(5, 38, 5), (5, 39, 5), (5, 40, 5), (5, 41, 5), (5, 42, 5),
(6, 38, 5), (6, 39, 5), (6, 40, 5), (6, 41, 5), (6, 42, 5),
(7, 38, 5), (7, 39, 5), (7, 40, 5), (7, 41, 5), (7, 42, 5),
(8, 38, 5), (8, 39, 5), (8, 40, 5), (8, 41, 5), (8, 42, 5),
(9, 38, 5), (9, 39, 5), (9, 40, 5), (9, 41, 5), (9, 42, 5),
(10, 38, 5), (10, 39, 5), (10, 40, 5), (10, 41, 5), (10, 42, 5),
(11, 38, 5), (11, 39, 5), (11, 40, 5), (11, 41, 5), (11, 42, 5),
(12, 38, 5), (12, 39, 5), (12, 40, 5), (12, 41, 5), (12, 42, 5),
(13, 38, 5), (13, 39, 5), (13, 40, 5), (13, 41, 5), (13, 42, 5),
(14, 38, 5), (14, 39, 5), (14, 40, 5), (14, 41, 9), (14, 42, 10),
(15, 38, 5), (15, 39, 5), (15, 40, 5), (15, 41, 5), (15, 42, 5),
(16, 38, 5), (16, 39, 5), (16, 40, 5), (16, 41, 5), (16, 42, 5),
(17, 38, 5), (17, 39, 5), (17, 40, 5), (17, 41, 5), (17, 42, 5),
(18, 38, 5), (18, 39, 5), (18, 40, 5), (18, 41, 5), (18, 42, 5),
(19, 38, 5), (19, 39, 5), (19, 40, 5), (19, 41, 5), (19, 42, 5),
(20, 38, 5), (20, 39, 5), (20, 40, 5), (20, 41, 5), (20, 42, 5);
GO