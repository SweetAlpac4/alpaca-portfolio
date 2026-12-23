// Isolated benchmark only. The harness checks input and output capacity before calling.
#![no_std]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }

static mut GRIDS: [[u32; 4]; 4096] = [[0; 4]; 4096];
static mut INDICES: [u32; 380000] = [0; 380000];

#[no_mangle]
pub fn grids() -> *mut u32 { core::ptr::addr_of_mut!(GRIDS).cast() }
#[no_mangle]
pub fn indices() -> *mut u32 { core::ptr::addr_of_mut!(INDICES).cast() }

#[no_mangle]
pub unsafe fn generate(n: usize) {
    for k in 0..n {
        let [base, rows, cols, offset] = GRIDS[k];
        let mut pos = offset as usize;
        for i in 0..rows - 1 {
            for j in 0..cols - 1 {
                let a = base + i * cols + j;
                let b = a + cols;
                for value in [a, b, b + 1, a, b + 1, a + 1] {
                    INDICES[pos] = value;
                    pos += 1;
                }
            }
        }
    }
}
