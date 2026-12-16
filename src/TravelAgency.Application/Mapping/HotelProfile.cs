using AutoMapper;
using TravelAgency.Application.Features.Hotels;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Mapping;

public class HotelProfile : Profile
{
    public HotelProfile()
    {
        CreateMap<CreateHotelDto, Hotel>(MemberList.Source);
        CreateMap<UpdateHotelDto, Hotel>(MemberList.Source);
        CreateMap<Hotel, HotelListItemDto>()
            .ForMember(d => d.DestinationName, o => o.MapFrom(s => s.Destination!.Name));
        CreateMap<Hotel, HotelDto>()
            .ForMember(d => d.DestinationName, o => o.MapFrom(s => s.Destination!.Name))
            .ForMember(d => d.CountryName, o => o.MapFrom(s => s.Destination!.Country!.Name));
    }
}
