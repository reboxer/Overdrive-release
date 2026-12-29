# Top-level native build: OverDrive's libraries (../cpp, unchanged), then React Native's appmodules library,
# which must be the top-level project and is added last so its build settings stay out of OverDrive's targets.
cmake_minimum_required(VERSION 3.22.1)
project(appmodules)

# The emulator build (x86_64) has only the interface: OverDrive's libraries exist for the car alone.
if(NOT ANDROID_ABI STREQUAL "x86_64")
  add_subdirectory(${CMAKE_CURRENT_SOURCE_DIR}/../cpp ${CMAKE_CURRENT_BINARY_DIR}/overdrive)
endif()

include(${REACT_ANDROID_DIR}/cmake-utils/ReactNative-application.cmake)
