//! Only the ABI bridge enters C++; no Python interpreter or subprocess is used.
use crate::{
    proto::{CpModelProto, CpSolverResponse, SatParameters},
    Result,
};
use libloading::Library;
use prost::Message;
use std::{ffi::c_void, path::PathBuf};
type Solve = unsafe extern "C" fn(
    *const c_void,
    i32,
    *const c_void,
    i32,
    i64,
    *mut *mut c_void,
    *mut i32,
) -> i32;
type Free = unsafe extern "C" fn(*mut c_void);
pub struct Native {
    _lib: Library,
    solve: Solve,
    free: Free,
}
impl Native {
    pub fn load() -> Result<Self> {
        let suffix = if cfg!(target_os = "macos") {
            "dylib"
        } else {
            "so"
        };
        let path = std::env::var_os("DMIN_CPSAT_BRIDGE")
            .map(PathBuf::from)
            .unwrap_or_else(|| {
                PathBuf::from(env!("CARGO_MANIFEST_DIR")).join(format!(
                    "../../../output/rust-engine/native/libdmin_cpsat.{suffix}"
                ))
            });
        unsafe {
            let lib = Library::new(&path)
                .map_err(|e| format!("CP-SAT bridge {}: {e}", path.display()))?;
            let solve = *lib
                .get::<Solve>(b"dmin_solve\0")
                .map_err(|e| e.to_string())?;
            let free = *lib.get::<Free>(b"dmin_free\0").map_err(|e| e.to_string())?;
            Ok(Self {
                _lib: lib,
                solve,
                free,
            })
        }
    }
    pub fn solve(
        &self,
        model: &CpModelProto,
        params: &SatParameters,
        fee_weight: i64,
    ) -> Result<CpSolverResponse> {
        let m = model.encode_to_vec();
        let p = params.encode_to_vec();
        let mut ptr = std::ptr::null_mut();
        let mut len = 0;
        let status = unsafe {
            (self.solve)(
                m.as_ptr().cast(),
                i32::try_from(m.len()).map_err(|e| e.to_string())?,
                p.as_ptr().cast(),
                i32::try_from(p.len()).map_err(|e| e.to_string())?,
                fee_weight,
                &mut ptr,
                &mut len,
            )
        };
        if status != 0 || ptr.is_null() || len <= 0 {
            if !ptr.is_null() {
                unsafe { (self.free)(ptr) }
            }
            return Err(format!("native CP-SAT bridge error: {status}"));
        }
        let response = unsafe {
            CpSolverResponse::decode(std::slice::from_raw_parts(ptr.cast::<u8>(), len as usize))
        }
        .map_err(|e| e.to_string());
        unsafe { (self.free)(ptr) };
        response
    }
}
