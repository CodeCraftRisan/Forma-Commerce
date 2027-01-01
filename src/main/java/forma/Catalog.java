package forma;

import java.util.List;

record Catalog(String name, String category, String material, String size, int price, int units) {
    static final List<Catalog> products = List.of(
        new Catalog("Sora Lounge Chair","Seating","Rust bouclé","82 × 76 × 72 cm",28500,8),
        new Catalog("Kiri Side Table","Tables","Walnut","45 × 45 × 48 cm",12500,12),
        new Catalog("Nami Table Lamp","Lighting","Opal glass","32 × 32 × 40 cm",6800,5),
        new Catalog("Reed Dining Chair","Seating","Oak & paper cord","56 × 52 × 78 cm",14900,16),
        new Catalog("Moss Sofa","Seating","Olive chenille","198 × 90 × 74 cm",64900,3),
        new Catalog("Dune Vessel","Objects","Sandstone ceramic","20 × 20 × 32 cm",3200,14),
        new Catalog("Arc Task Lamp","Lighting","Brushed steel","24 × 48 × 54 cm",8900,9),
        new Catalog("Linea Bench","Seating","Solid oak","120 × 40 × 45 cm",22500,4),
        new Catalog("Terra Pouf","Seating","Cocoa velvet","60 × 60 × 38 cm",9800,6)
    );
}
