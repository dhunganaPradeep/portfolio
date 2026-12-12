package main

import "testing"

func TestValid(t *testing.T) {
 cases := []struct { value string; min, max int; want bool }{
  {"hello", 1, 10, true},
  {"", 1, 10, false},
  {"longer", 1, 3, false},
  {"nul\x00byte", 1, 20, false},
 }
 for _, tc := range cases {
  if got := valid(tc.value, tc.min, tc.max); got != tc.want {
   t.Errorf("valid(%q) = %v, want %v", tc.value, got, tc.want)
  }
 }
}
